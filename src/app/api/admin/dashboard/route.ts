import { prisma } from "@/lib/db";
import { ok, requireStaff } from "@/lib/api";
import { PERMISSIONS, hasPermission } from "@/lib/rbac";
import { expirePendingOrders } from "@/lib/orders";

/**
 * GET /api/admin/dashboard?range=day|week|month|year
 * Doanh thu chỉ tính đơn đã thanh toán/hoàn thành và KHÔNG phải giao dịch thử nghiệm (isTest).
 * Lợi nhuận dự kiến = tổng (đơn giá - giá nhập) * số lượng trên các đơn hợp lệ.
 */
export async function GET(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.DASHBOARD_VIEW);
  if (response) return response;
  const canViewCost = hasPermission(session!.user.permissions, PERMISSIONS.COST_VIEW);

  await expirePendingOrders().catch(() => undefined);

  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") || "month";

  const now = new Date();
  const start = new Date(now);
  if (range === "day") start.setHours(0, 0, 0, 0);
  else if (range === "week") start.setDate(now.getDate() - 6);
  else if (range === "year") start.setMonth(0, 1), start.setHours(0, 0, 0, 0);
  else start.setDate(1), start.setHours(0, 0, 0, 0);

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);

  const paidStatuses = ["PAID"] as const;

  // Doanh thu các kỳ
  const revenueOf = async (from: Date) => {
    const agg = await prisma.order.aggregate({
      where: {
        paymentStatus: "PAID",
        status: { notIn: ["CANCELLED", "REFUNDED", "RETURNED"] },
        payment: { isTest: false },
        createdAt: { gte: from },
      },
      _sum: { total: true },
      _count: { id: true },
    });
    return { revenue: Number(agg._sum.total ?? 0), orders: agg._count.id };
  };

  const [revToday, revMonth, revYear, revRange] = await Promise.all([
    revenueOf(todayStart),
    revenueOf(monthStart),
    revenueOf(yearStart),
    revenueOf(start),
  ]);

  // Biểu đồ doanh thu theo ngày trong khoảng đã chọn (tối đa 31 ngày gần nhất)
  const chartDays = range === "year" ? 12 : range === "day" ? 1 : range === "week" ? 7 : 30;
  const chartFrom = new Date(now);
  chartFrom.setDate(chartFrom.getDate() - (chartDays - 1));
  chartFrom.setHours(0, 0, 0, 0);

  const chartOrders = await prisma.order.findMany({
    where: {
      paymentStatus: "PAID",
      status: { notIn: ["CANCELLED", "REFUNDED", "RETURNED"] },
      payment: { isTest: false },
      createdAt: { gte: range === "year" ? yearStart : chartFrom },
    },
    select: { createdAt: true, total: true },
  });

  const bucketKey = (d: Date) => {
    if (range === "year") return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  };
  const buckets = new Map<string, { label: string; revenue: number; orders: number }>();
  if (range === "year") {
    for (let m = 0; m < 12; m++) buckets.set(`${now.getFullYear()}-${String(m + 1).padStart(2, "0")}`, { label: `T${m + 1}`, revenue: 0, orders: 0 });
  } else {
    for (let i = chartDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = bucketKey(d);
      buckets.set(key, { label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`, revenue: 0, orders: 0 });
    }
  }
  for (const o of chartOrders) {
    const key = bucketKey(o.createdAt);
    const b = buckets.get(key);
    if (b) {
      b.revenue += Number(o.total);
      b.orders += 1;
    }
  }

  // Trạng thái đơn hàng
  const statusGroups = await prisma.order.groupBy({ by: ["status"], _count: { id: true } });
  const statusCounts: Record<string, number> = {};
  for (const g of statusGroups) statusCounts[g.status] = g._count.id;

  // Phương thức thanh toán
  const methodGroups = await prisma.order.groupBy({ by: ["paymentMethod"], _count: { id: true }, _sum: { total: true } });

  // COD chưa đối soát: đã giao nhưng chưa xác nhận nhận tiền, hoặc đang giao
  const codUnreconciled = await prisma.order.findMany({
    where: {
      paymentMethod: "COD",
      paymentStatus: { not: "PAID" },
      status: { in: ["PENDING_CONFIRMATION", "CONFIRMED", "PACKING", "SHIPPING", "DELIVERED", "COMPLETED"] },
    },
    select: { total: true },
  });
  const codPendingCount = codUnreconciled.length;
  const codPendingAmount = codUnreconciled.reduce((s, o) => s + Number(o.total), 0);

  // Sản phẩm bán chạy
  const topProducts = await prisma.product.findMany({
    orderBy: { soldCount: "desc" },
    take: 8,
    select: { id: true, name: true, slug: true, soldCount: true, price: true, salePrice: true, images: { take: 1, select: { thumbUrl: true, url: true } } },
  });

  // Sản phẩm sắp hết hàng
  const lowStock = await prisma.$queryRaw<
    {
      variantId: string;
      sku: string;
      variantName: string;
      productName: string;
      quantity: number;
      reserved: number;
      available: number;
      threshold: number;
    }[]
  >`
    SELECT v."id" as "variantId", v."sku" as "sku", v."name" as "variantName", p."name" as "productName",
           i."quantity" as "quantity", i."reserved" as "reserved",
           (i."quantity" - i."reserved") as "available", i."lowStockThreshold" as "threshold"
    FROM "Inventory" i
    JOIN "ProductVariant" v ON v."id" = i."variantId"
    JOIN "Product" p ON p."id" = v."productId"
    WHERE p."status" = 'ACTIVE' AND (i."quantity" - i."reserved") <= i."lowStockThreshold"
    ORDER BY (i."quantity" - i."reserved") ASC
    LIMIT 12
  `;

  // Lợi nhuận dự kiến (chỉ tính đơn PAID hợp lệ, bỏ giao dịch test)
  let profit = 0;
  if (canViewCost) {
    const items = await prisma.orderItem.findMany({
      where: {
        order: {
          paymentStatus: "PAID",
          status: { notIn: ["CANCELLED", "REFUNDED", "RETURNED"] },
          payment: { isTest: false },
          createdAt: { gte: start },
        },
      },
      select: { unitPrice: true, costPrice: true, quantity: true },
    });
    profit = items.reduce(
      (s, i) => s + (Number(i.unitPrice) - Number(i.costPrice ?? 0)) * i.quantity,
      0
    );
  }

  // Tổng đơn & khách
  const [totalOrders, newOrdersToday, totalCustomers, newCustomersMonth] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.customer.count(),
    prisma.customer.count({ where: { createdAt: { gte: monthStart } } }),
  ]);

  void paidStatuses;

  return ok({
    range,
    revenue: {
      today: revToday.revenue,
      month: revMonth.revenue,
      year: revYear.revenue,
      range: revRange.revenue,
      rangeOrders: revRange.orders,
      totalPaidOrders: await prisma.order.count({ where: { paymentStatus: "PAID", status: { notIn: ["CANCELLED", "REFUNDED", "RETURNED"] }, payment: { isTest: false } } }),
    },
    profit: canViewCost ? profit : null,
    orders: {
      total: totalOrders,
      newToday: newOrdersToday,
      statusCounts,
      pending: (statusCounts["PENDING_CONFIRMATION"] ?? 0) + (statusCounts["PENDING_PAYMENT"] ?? 0),
      delivered: (statusCounts["DELIVERED"] ?? 0) + (statusCounts["COMPLETED"] ?? 0),
      cancelled: statusCounts["CANCELLED"] ?? 0,
    },
    cod: { pendingCount: codPendingCount, pendingAmount: codPendingAmount },
    paymentMethods: methodGroups.map((m) => ({
      method: m.paymentMethod,
      count: m._count.id,
      amount: Number(m._sum.total ?? 0),
    })),
    chart: [...buckets.entries()].map(([key, v]) => ({ key, label: v.label, revenue: v.revenue, orders: v.orders })),
    topProducts: topProducts.map((p) => ({ ...p, price: Number(p.salePrice ?? p.price) })),
    lowStock: lowStock.map((l) => ({
      ...l,
      quantity: Number(l.quantity),
      reserved: Number(l.reserved),
      available: Number(l.available),
      threshold: Number(l.threshold),
    })),
    customers: { total: totalCustomers, newThisMonth: newCustomersMonth },
  });
}

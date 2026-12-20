import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";

/** GET /api/admin/orders/export?from=&to=&status= – xuất đơn hàng ra CSV (Excel) */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.ORDERS_VIEW);
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const status = searchParams.get("status") || "";

  const orders = await prisma.order.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(`${from}T00:00:00+07:00`) } : {}),
              ...(to ? { lte: new Date(`${to}T23:59:59.999+07:00`) } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 5000,
    include: { items: { select: { sku: true, productName: true, variantName: true, quantity: true, unitPrice: true } } },
  });

  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = [
    "Mã đơn", "Ngày tạo", "Trạng thái", "Thanh toán", "Phương thức",
    "Người nhận", "SĐT", "Tỉnh/Thành", "Quận/Huyện", "Phường/Xã", "Địa chỉ",
    "Tạm tính", "Giảm mua nhiều", "Giảm mã", "Phí ship", "Tổng", "Mã vận đơn",
    "Mã giảm giá", "Ghi chú", "Sản phẩm",
  ];

  const rows = orders.map((o) => {
    const items = o.items.map((i) => `${i.sku} ${i.productName} (${i.variantName}) x${i.quantity}`).join("; ");
    return [
      o.code,
      new Date(o.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
      orderStatusLabel(o.status),
      paymentStatusLabel(o.paymentStatus),
      paymentMethodLabel(o.paymentMethod),
      o.shippingName,
      o.shippingPhone,
      o.shippingProvince,
      o.shippingDistrict,
      o.shippingWard,
      o.shippingAddress,
      Number(o.subtotal),
      Number(o.tierDiscount),
      Number(o.couponDiscount),
      Number(o.shippingFee),
      Number(o.total),
      o.trackingCode ?? "",
      o.couponCode ?? "",
      o.note ?? "",
      items,
    ]
      .map(esc)
      .join(",");
  });

  const csv = "\uFEFF" + header.join(",") + "\n" + rows.join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nea-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

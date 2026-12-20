import { prisma } from "@/lib/db";
import { ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { expirePendingOrders } from "@/lib/orders";

/** GET /api/admin/orders?q=&status=&paymentStatus=&from=&to=&page= */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.ORDERS_VIEW);
  if (response) return response;

  await expirePendingOrders().catch(() => undefined);

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)));
  const q = (searchParams.get("q") || "").trim();
  const status = searchParams.get("status") || "";
  const paymentStatus = searchParams.get("paymentStatus") || "";
  const paymentMethod = searchParams.get("paymentMethod") || "";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";

  const where = {
    ...(status ? { status: status as never } : {}),
    ...(paymentStatus ? { paymentStatus: paymentStatus as never } : {}),
    ...(paymentMethod ? { paymentMethod: paymentMethod as never } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(`${from}T00:00:00+07:00`) } : {}),
            ...(to ? { lte: new Date(`${to}T23:59:59.999+07:00`) } : {}),
          },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { code: { contains: q.toUpperCase() } },
            { shippingName: { contains: q, mode: "insensitive" as const } },
            { shippingPhone: { contains: q } },
            { shippingEmail: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        items: { select: { id: true, productName: true, variantName: true, quantity: true, unitPrice: true, image: true } },
        payment: { select: { method: true, status: true, isTest: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return ok({ items, total, page, pages: Math.ceil(total / limit), limit });
}

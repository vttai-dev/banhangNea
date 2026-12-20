import { prisma } from "@/lib/db";
import { ok, requireUser } from "@/lib/api";

/** GET /api/account/orders – lịch sử mua hàng của khách đã đăng nhập */
export async function GET() {
  const { session, response } = await requireUser();
  if (response) return response;

  const orders = await prisma.order.findMany({
    where: { userId: session!.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      items: { select: { id: true, productName: true, variantName: true, image: true, quantity: true, unitPrice: true, lineTotal: true, slug: true } },
      payment: { select: { method: true, status: true } },
    },
  });

  return ok({
    orders: orders.map((o) => ({
      ...o,
      subtotal: Number(o.subtotal),
      tierDiscount: Number(o.tierDiscount),
      couponDiscount: Number(o.couponDiscount),
      shippingFee: Number(o.shippingFee),
      shippingDiscount: Number(o.shippingDiscount),
      total: Number(o.total),
      codAmount: o.codAmount != null ? Number(o.codAmount) : null,
      items: o.items.map((i) => ({ ...i, unitPrice: Number(i.unitPrice), lineTotal: Number(i.lineTotal) })),
    })),
  });
}

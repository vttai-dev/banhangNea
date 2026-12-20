import { auth } from "@/auth";
import { fail, getClientIp, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { checkoutSchema } from "@/lib/validation";
import { createOrder, OrderError } from "@/lib/orders";
import { prisma } from "@/lib/db";
import { getCartToken } from "@/lib/server-cart";

/** POST /api/orders – tạo đơn hàng (giá, tồn kho, mã giảm giá, phí ship đều tính lại ở server) */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`order-create:${ip}`, 20, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Thông tin đặt hàng không hợp lệ", 422);
  }

  const session = await auth();
  const data = parsed.data;

  try {
    const result = await createOrder(
      {
        items: data.items,
        couponCode: data.couponCode || null,
        shippingName: data.shippingName,
        shippingPhone: data.shippingPhone,
        shippingEmail: data.shippingEmail || null,
        shippingProvince: data.shippingProvince,
        shippingProvinceCode: data.shippingProvinceCode || null,
        shippingDistrict: data.shippingDistrict,
        shippingWard: data.shippingWard,
        shippingAddress: data.shippingAddress,
        note: data.note || null,
        paymentMethod: data.paymentMethod,
      },
      session?.user?.id ?? null
    );

    // Xóa giỏ hàng server sau khi tạo đơn thành công (đọc token từ cookie httpOnly)
    const cartToken = data.cartToken || (await getCartToken());
    if (cartToken) {
      const cart = await prisma.cart.findUnique({ where: { token: cartToken } });
      if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }

    return ok(
      {
        orderCode: result.order.code,
        orderId: result.order.id,
        status: result.order.status,
        paymentStatus: result.payment.status,
        total: Number(result.order.total),
        paymentMethod: result.order.paymentMethod,
        checkoutUrl: result.checkoutUrl ?? result.payment.checkoutUrl ?? null,
        qrData: result.qrData ?? result.payment.qrData ?? null,
        isTest: result.isTest ?? result.payment.isTest,
        message: result.message ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof OrderError) return fail(err.message, err.status);
    console.error("[api/orders POST]", (err as Error).message);
    return fail("Không tạo được đơn hàng, vui lòng thử lại", 500);
  }
}

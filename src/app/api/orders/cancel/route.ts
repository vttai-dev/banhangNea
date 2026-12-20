import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { cancelOrderRequestSchema } from "@/lib/validation-cart";
import { cancelOrder, OrderError } from "@/lib/orders";

/** POST /api/orders/cancel { orderCode, phone, reason } – khách tự hủy đơn khi chưa đóng gói */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`order-cancel:${ip}`, 15, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = cancelOrderRequestSchema.safeParse(body);
  if (!parsed.success) return fail("Thông tin hủy đơn không hợp lệ", 422);

  const order = await prisma.order.findUnique({
    where: { code: parsed.data.orderCode.trim().toUpperCase() },
    select: { id: true, shippingPhone: true, code: true },
  });
  if (!order || order.shippingPhone.replace(/\s+/g, "") !== parsed.data.phone.replace(/\s+/g, "")) {
    return fail("Không tìm thấy đơn hàng hoặc số điện thoại không khớp", 404);
  }

  try {
    const updated = await cancelOrder(order.id, {
      reason: parsed.data.reason || "Khách hàng hủy đơn",
      byCustomer: true,
    });
    return ok({
      code: updated.code,
      status: updated.status,
      message: "Đơn hàng đã được hủy. Tồn kho đã được hoàn lại.",
    });
  } catch (err) {
    if (err instanceof OrderError) return fail(err.message, err.status);
    console.error("[api/orders/cancel]", (err as Error).message);
    return fail("Không hủy được đơn hàng", 500);
  }
}

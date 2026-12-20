import { fail, getClientIp, ok } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { orderLookupSchema } from "@/lib/validation";
import { findOrderForLookup, expirePendingOrders } from "@/lib/orders";

/** GET /api/orders/lookup?code=NEA...&phone=09... – tra cứu đơn bằng mã đơn + SĐT */
export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`lookup:${ip}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { searchParams } = new URL(req.url);
  const parsed = orderLookupSchema.safeParse({
    orderCode: searchParams.get("code") ?? "",
    phone: searchParams.get("phone") ?? "",
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Thông tin tra cứu không hợp lệ", 422);
  }

  // Dọn các đơn quá hạn thanh toán trước khi trả kết quả
  await expirePendingOrders().catch(() => undefined);

  const order = await findOrderForLookup(parsed.data.orderCode, parsed.data.phone);
  if (!order) {
    return fail("Không tìm thấy đơn hàng. Vui lòng kiểm tra lại mã đơn và số điện thoại.", 404);
  }

  return ok({ order });
}

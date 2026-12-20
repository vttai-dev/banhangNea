import { auth } from "@/auth";
import { getClientIp, ok, readJson } from "@/lib/api";
import { summarizeCart } from "@/lib/cart";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { cartValidateItemsSchema } from "@/lib/validation-cart";

/** POST /api/cart/summary – tính lại tổng tiền cho danh sách items (dùng ở trang thanh toán / áp mã) */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`cart-summary:${ip}`, 120, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = cartValidateItemsSchema.safeParse(body);
  if (!parsed.success) return ok({ summary: await summarizeCart({ items: [] }) });

  const session = await auth();
  const { items, couponCode, province, phone } = parsed.data;

  const summary = await summarizeCart({
    items,
    couponCode: couponCode || null,
    province: province || null,
    userId: session?.user?.id ?? null,
    phone: phone || null,
  });

  return ok({ summary });
}

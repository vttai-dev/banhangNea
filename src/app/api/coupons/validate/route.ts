import { auth } from "@/auth";
import { getClientIp, ok, readJson, fail } from "@/lib/api";
import { summarizeCart } from "@/lib/cart";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { couponValidateRequestSchema } from "@/lib/validation-cart";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`coupon:${ip}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = couponValidateRequestSchema.safeParse(body);
  if (!parsed.success) return fail("Dữ liệu không hợp lệ", 422);

  const session = await auth();
  const summary = await summarizeCart({
    items: parsed.data.items,
    couponCode: parsed.data.code,
    userId: session?.user?.id ?? null,
  });

  return ok({
    couponCode: summary.couponCode,
    valid: summary.couponValid,
    message: summary.couponMessage,
    couponDiscount: summary.couponDiscount,
    shippingDiscount: summary.shippingDiscount,
    summary,
  });
}

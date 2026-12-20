import { getClientIp, ok, readJson } from "@/lib/api";
import { summarizeCart } from "@/lib/cart";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { shippingQuoteRequestSchema } from "@/lib/validation-cart";
import { getShippingSettings } from "@/lib/settings";
import { getShippingQuote } from "@/lib/shipping";
import { resolveCart } from "@/lib/cart";

/** POST /api/shipping/quote – tính phí vận chuyển theo tỉnh/thành và giỏ hàng */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`shipping-quote:${ip}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = shippingQuoteRequestSchema.safeParse(body);
  if (!parsed.success) return ok({ quote: null });

  const { province, items } = parsed.data;
  const config = await getShippingSettings();

  if (!items || items.length === 0) {
    const quote = await getShippingQuote({ province: province || "", weightGram: 0, subtotal: 0 }, config);
    return ok({ quote });
  }

  const summary = await summarizeCart({ items, province: province || null });
  const { lines } = await resolveCart(items);
  const weightGram = lines.reduce((s, l) => s + l.weightGram * l.quantity, 0);

  return ok({
    quote: {
      fee: summary.shippingFee >= 0 ? (summary.shippingDiscount > 0 ? 0 : summary.shippingFee) : summary.shippingFee,
      originalFee: summary.shippingOriginalFee,
      freeShip: summary.freeShip,
      shippingDiscount: summary.shippingDiscount,
      estimatedDelivery: summary.estimatedDelivery,
      weightGram,
      freeShipThreshold: config.freeShipThreshold,
      freeShipEnabled: config.freeShipEnabled,
    },
  });
}

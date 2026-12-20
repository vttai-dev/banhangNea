import { ok } from "@/lib/api";
import { suggestProducts } from "@/lib/catalog";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/api";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`suggest:${ip}`, 120, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 80);
  if (!q) return ok({ items: [] });

  const items = await suggestProducts(q, 6);
  return ok({
    items: items.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: p.salePrice ?? p.price,
      originalPrice: p.originalPrice ?? p.price,
      image: p.images[0]?.thumbUrl || p.images[0]?.url || null,
      category: p.category.name,
    })),
  });
}

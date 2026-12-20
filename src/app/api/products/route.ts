import { fail, ok } from "@/lib/api";
import { listProducts, getFilterFacets } from "@/lib/catalog";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const num = (key: string) => {
      const v = searchParams.get(key);
      if (v == null || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };

    const result = await listProducts({
      q: searchParams.get("q") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      minPrice: num("minPrice"),
      maxPrice: num("maxPrice"),
      color: searchParams.get("color") ?? undefined,
      inStock: searchParams.get("inStock") === "1",
      sale: searchParams.get("sale") === "1",
      featured: searchParams.get("featured") === "1",
      sort: searchParams.get("sort") ?? undefined,
      page: num("page") ?? 1,
      limit: num("limit") ?? 12,
    });

    const payload: Record<string, unknown> = { ...result };
    if (searchParams.get("facets") === "1") {
      payload.facets = await getFilterFacets();
    }
    return ok(payload);
  } catch (err) {
    console.error("[api/products]", (err as Error).message);
    return fail("Không tải được danh sách sản phẩm", 500);
  }
}

import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { getCategoriesPublic, getFilterFacets, listProducts } from "@/lib/catalog";
import { ProductCard } from "@/components/shop/product-card";
import { ProductFilters, SortSelect, type FilterState } from "@/components/shop/product-filters";
import { Pagination } from "@/components/shop/pagination";
import { Breadcrumb } from "@/components/shop/breadcrumb";
import { MobileSearchBar } from "@/components/shop/header";
import { Button } from "@/components/ui/button";

export interface CatalogViewProps {
  title: string;
  description?: string;
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
  fixed?: {
    category?: string;
    sale?: boolean;
    sort?: string;
    featured?: boolean;
  };
  breadcrumb: { label: string; href?: string }[];
  hideFilters?: boolean;
  hideCategoryFilter?: boolean;
  showSaleFilter?: boolean;
  showMobileSearch?: boolean;
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export async function CatalogView({
  title,
  description,
  basePath,
  searchParams,
  fixed,
  breadcrumb,
  hideFilters,
  hideCategoryFilter,
  showSaleFilter,
  showMobileSearch,
}: CatalogViewProps) {
  const q = first(searchParams.q)?.trim() || undefined;
  const category = fixed?.category ?? first(searchParams.category) ?? undefined;
  const minPriceRaw = first(searchParams.minPrice);
  const maxPriceRaw = first(searchParams.maxPrice);
  const color = first(searchParams.color) || undefined;
  const inStock = first(searchParams.inStock) === "1";
  const sale = fixed?.sale ? true : first(searchParams.sale) === "1";
  const sort = fixed?.sort ?? (first(searchParams.sort) || "featured");
  const page = Math.max(1, Number(first(searchParams.page) || 1) || 1);

  const [result, categories, facets] = await Promise.all([
    listProducts({
      q,
      category,
      minPrice: minPriceRaw ? Number(minPriceRaw) || undefined : undefined,
      maxPrice: maxPriceRaw ? Number(maxPriceRaw) || undefined : undefined,
      color,
      inStock,
      sale,
      featured: fixed?.featured,
      sort,
      page,
      limit: 12,
    }),
    getCategoriesPublic(),
    getFilterFacets(),
  ]);

  const current: FilterState = {
    q,
    category: first(searchParams.category),
    minPrice: minPriceRaw,
    maxPrice: maxPriceRaw,
    color,
    inStock: inStock ? "1" : undefined,
    sale: first(searchParams.sale),
    sort: first(searchParams.sort),
  };

  const pageParams: Record<string, string | undefined> = {
    q,
    category: fixed?.category ? undefined : current.category,
    minPrice: minPriceRaw,
    maxPrice: maxPriceRaw,
    color,
    inStock: inStock ? "1" : undefined,
    sale: current.sale,
    sort: current.sort,
  };

  return (
    <div className="container-page py-6 sm:py-8">
      <Breadcrumb items={breadcrumb} />

      {showMobileSearch && (
        <div className="mb-4 md:hidden">
          <MobileSearchBar />
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="section-title">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-muted">{description}</p>}
          <p className="mt-1.5 text-xs text-ink-light">
            {result.total > 0
              ? `Tìm thấy ${result.total} sản phẩm${q ? ` cho “${q}”` : ""}`
              : q
                ? `Không có sản phẩm nào khớp với “${q}”`
                : "Chưa có sản phẩm trong mục này"}
            {result.pages > 1 ? ` · Trang ${result.page}/${result.pages}` : ""}
          </p>
        </div>
        {!hideFilters && (
          <SortSelect basePath={basePath} current={current} fixedCategory={fixed?.category} showSaleFilter={showSaleFilter} />
        )}
      </div>

      <div className="flex items-start gap-6">
        {!hideFilters && (
          <ProductFilters
            basePath={basePath}
            categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
            colors={facets.colors}
            current={current}
            fixedCategory={fixed?.category}
            hideCategory={hideCategoryFilter}
            showSaleFilter={showSaleFilter}
          />
        )}

        <div className="min-w-0 flex-1">
          {result.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cream-300 bg-white px-6 py-16 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-100">
                <PackageSearch className="h-7 w-7 text-brand-400" />
              </span>
              <p className="mt-3 font-medium text-ink">Không tìm thấy sản phẩm phù hợp</p>
              <p className="mt-1 max-w-sm text-sm text-ink-muted">
                {q
                  ? "Thử từ khóa khác (có dấu hoặc không dấu đều được) hoặc bỏ bớt bộ lọc."
                  : "Hãy thử bỏ bớt bộ lọc hoặc khám phá các sản phẩm khác của NEA."}
              </p>
              <div className="mt-4 flex gap-2">
                <Button asChild><Link href="/san-pham">Xem tất cả sản phẩm</Link></Button>
                {q && (
                  <Button asChild variant="outline"><Link href="/">Về trang chủ</Link></Button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 xl:grid-cols-4">
                {result.items.map((p, i) => (
                  <ProductCard key={p.id} product={p} priority={i < 4} />
                ))}
              </div>
              <Pagination page={result.page} pages={result.pages} basePath={basePath} params={pageParams} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

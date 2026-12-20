"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/controls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface FilterState {
  q?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  color?: string;
  inStock?: string;
  sale?: string;
  sort?: string;
  page?: string;
}

interface Props {
  basePath: string;
  categories: { id: string; name: string; slug: string }[];
  colors: string[];
  current: FilterState;
  fixedCategory?: string;
  hideCategory?: boolean;
  showSaleFilter?: boolean;
}

const SORT_OPTIONS = [
  { value: "featured", label: "Nổi bật" },
  { value: "bestseller", label: "Bán chạy" },
  { value: "newest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá thấp → cao" },
  { value: "price_desc", label: "Giá cao → thấp" },
  { value: "popular", label: "Đánh giá cao" },
  { value: "name_asc", label: "Tên A → Z" },
];

const PRICE_PRESETS = [
  { label: "Dưới 50.000₫", min: "", max: "50000" },
  { label: "50.000₫ – 100.000₫", min: "50000", max: "100000" },
  { label: "100.000₫ – 200.000₫", min: "100000", max: "200000" },
  { label: "Trên 200.000₫", min: "200000", max: "" },
];

export function ProductFilters({ basePath, categories, colors, current, fixedCategory, hideCategory, showSaleFilter }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(current.minPrice || "");
  const [maxPrice, setMaxPrice] = useState(current.maxPrice || "");
  const [category, setCategory] = useState(current.category || "all");
  const [color, setColor] = useState(current.color || "all");
  const [inStock, setInStock] = useState(current.inStock === "1");
  const [sale, setSale] = useState(current.sale === "1");
  const [sort, setSort] = useState(current.sort || "featured");

  useEffect(() => {
    setMinPrice(current.minPrice || "");
    setMaxPrice(current.maxPrice || "");
    setCategory(current.category || "all");
    setColor(current.color || "all");
    setInStock(current.inStock === "1");
    setSale(current.sale === "1");
    setSort(current.sort || "featured");
  }, [current.category, current.minPrice, current.maxPrice, current.color, current.inStock, current.sale, current.sort]);

  function buildParams(overrides: Partial<FilterState> = {}) {
    const state: FilterState = {
      q: current.q,
      category: fixedCategory ? undefined : category !== "all" ? category : undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      color: color !== "all" ? color : undefined,
      inStock: inStock ? "1" : undefined,
      sale: showSaleFilter && sale ? "1" : current.sale,
      sort: sort !== "featured" ? sort : undefined,
      ...overrides,
    };
    const params = new URLSearchParams();
    Object.entries(state).forEach(([k, v]) => {
      if (v) params.set(k, String(v));
    });
    if (overrides.page) params.set("page", overrides.page);
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  function apply(close = false) {
    if (close) setOpen(false);
    router.push(buildParams());
  }

  function clearAll() {
    setOpen(false);
    router.push(basePath);
  }

  function applyPricePreset(min: string, max: string) {
    setMinPrice(min);
    setMaxPrice(max);
    router.push(
      buildParams({ minPrice: min || undefined, maxPrice: max || undefined, page: undefined })
    );
  }

  const activeCount =
    (category !== "all" && !hideCategory ? 1 : 0) +
    (minPrice || maxPrice ? 1 : 0) +
    (color !== "all" ? 1 : 0) +
    (inStock ? 1 : 0) +
    (showSaleFilter && sale && !current.sale ? 1 : 0);

  const filterBody = (
    <div className="space-y-5">
      {!hideCategory && categories.length > 0 && (
        <div className="space-y-2">
          <Label>Danh mục</Label>
          <Select value={category} onValueChange={(v) => { setCategory(v); router.push(buildParams({ category: v !== "all" ? v : undefined, page: undefined })); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả danh mục</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.slug}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <Label>Khoảng giá</Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Từ"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="h-9"
            aria-label="Giá từ"
          />
          <span className="text-ink-light">–</span>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Đến"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="h-9"
            aria-label="Giá đến"
          />
        </div>
        <div className="grid grid-cols-1 gap-1.5 pt-1">
          {PRICE_PRESETS.map((p) => {
            const active = (minPrice || "") === p.min && (maxPrice || "") === p.max;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPricePreset(p.min, p.max)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-left text-xs transition",
                  active ? "bg-brand-500 text-white" : "bg-cream-100 text-ink-muted hover:bg-cream-200"
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {colors.length > 0 && (
        <div className="space-y-2">
          <Label>Màu sắc</Label>
          <Select value={color} onValueChange={(v) => { setColor(v); router.push(buildParams({ color: v !== "all" ? v : undefined, page: undefined })); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả màu</SelectItem>
              {colors.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2.5">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
          <Checkbox
            checked={inStock}
            onCheckedChange={(v) => {
              const checked = v === true;
              setInStock(checked);
              router.push(buildParams({ inStock: checked ? "1" : undefined, page: undefined }));
            }}
          />
          Chỉ hiển thị sản phẩm còn hàng
        </label>
        {showSaleFilter && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <Checkbox
              checked={sale}
              onCheckedChange={(v) => {
                const checked = v === true;
                setSale(checked);
                router.push(buildParams({ sale: checked ? "1" : undefined, page: undefined }));
              }}
            />
            Đang khuyến mãi
          </label>
        )}
      </div>

      <div className="flex gap-2">
        <Button type="button" onClick={() => apply(true)} className="flex-1">Áp dụng giá</Button>
        {activeCount > 0 && (
          <Button type="button" variant="outline" onClick={clearAll}>
            Xóa lọc
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-32 rounded-2xl border border-cream-300 bg-white p-5 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <SlidersHorizontal className="h-4 w-4 text-brand-500" /> Bộ lọc
            </h2>
            {activeCount > 0 && (
              <button type="button" onClick={clearAll} className="text-xs text-brand-700 hover:underline">
                Xóa hết
              </button>
            )}
          </div>
          {filterBody}
        </div>
      </aside>

      {/* Mobile toolbar: filter + sort */}
      <div className="mb-4 flex items-center gap-2 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="relative">
              <SlidersHorizontal className="mr-1.5 h-4 w-4" /> Lọc
              {activeCount > 0 && (
                <span className="ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                  {activeCount}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="overflow-y-auto p-0">
            <SheetHeader>
              <SheetTitle>Bộ lọc sản phẩm</SheetTitle>
            </SheetHeader>
            <div className="p-5">{filterBody}</div>
          </SheetContent>
        </Sheet>

        <div className="ml-auto flex items-center gap-2">
          <Select value={sort} onValueChange={(v) => { setSort(v); router.push(buildParams({ sort: v !== "featured" ? v : undefined, page: undefined })); }}>
            <SelectTrigger className="h-8 w-[170px] rounded-full text-xs">
              <SelectValue placeholder="Sắp xếp" />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Desktop sort row is rendered by parent via SortSelectExport */}
      <input type="hidden" value={sort} data-sort={sort} readOnly />
    </>
  );
}

/** Select sắp xếp cho desktop – dùng chung logic với bộ lọc */
export function SortSelect({ basePath, current, fixedCategory, showSaleFilter }: { basePath: string; current: FilterState; fixedCategory?: string; showSaleFilter?: boolean }) {
  const router = useRouter();
  const sort = current.sort || "featured";

  function change(value: string) {
    const params = new URLSearchParams();
    Object.entries({ ...current, sort: value !== "featured" ? value : undefined, page: undefined }).forEach(([k, v]) => {
      if (v && k !== "page") params.set(k, String(v));
    });
    if (fixedCategory) params.delete("category");
    if (!showSaleFilter && !current.sale) params.delete("sale");
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  return (
    <div className="hidden items-center gap-2 lg:flex">
      <span className="text-xs text-ink-muted">Sắp xếp:</span>
      <Select value={sort} onValueChange={change}>
        <SelectTrigger className="h-9 w-[180px] rounded-full text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SORT_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {current.sort && (
        <button type="button" onClick={() => change("featured")} className="flex items-center gap-1 text-xs text-brand-700 hover:underline">
          <X className="h-3 w-3" /> Bỏ sắp xếp
        </button>
      )}
    </div>
  );
}

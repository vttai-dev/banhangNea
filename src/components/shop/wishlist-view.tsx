"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/shop/product-card";
import type { ProductCard as ProductCardType } from "@/lib/catalog";

export function WishlistView() {
  const [items, setItems] = useState<ProductCardType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/wishlist")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((json) => setItems(json.items || []))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <div className="aspect-square animate-pulse rounded-2xl bg-cream-100" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-cream-100" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-cream-100" />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cream-300 bg-white px-6 py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream-100">
          <Heart className="h-6 w-6 text-brand-400" />
        </span>
        <p className="mt-3 font-medium text-ink">Danh sách yêu thích đang trống</p>
        <p className="mt-1 text-sm text-ink-muted">Bấm biểu tượng trái tim ♥ trên sản phẩm để lưu lại cho lần sau.</p>
        <Button asChild className="mt-4"><Link href="/san-pham">Khám phá sản phẩm</Link></Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="section-title">Sản phẩm yêu thích</h1>
      <p className="mb-4 mt-1 text-sm text-ink-muted">Bạn đã lưu {items.length} sản phẩm.</p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}

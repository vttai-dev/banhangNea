import Link from "next/link";
import { ImageOff, Star } from "lucide-react";
import type { ProductCard as ProductCardType } from "@/lib/catalog";
import { formatVND, percentOff } from "@/lib/format";
import { cn } from "@/lib/utils";
import { QuickAddButton } from "@/components/shop/quick-add-button";

export function ProductCard({
  product,
  className,
  priority = false,
}: {
  product: ProductCardType;
  className?: string;
  priority?: boolean;
}) {
  const price = Number(product.salePrice ?? product.price);
  const original = Number(product.originalPrice ?? product.price);
  const off = percentOff(price, original);
  const image = product.images[0];
  const totalStock = product.variants.reduce(
    (s, v) => s + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
    0
  );
  const soldOut = totalStock <= 0;
  const isNew = Date.now() - new Date(product.createdAt).getTime() < 30 * 24 * 60 * 60 * 1000;
  const colors = Array.from(new Set(product.variants.map((v) => v.color).filter(Boolean))) as string[];

  const firstVariant = product.variants.find(
    (v) => Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)) > 0
  ) ?? product.variants[0];

  const imgSrc = image?.smUrl || image?.url || null;
  const imgSrcSet = image
    ? [image.thumbUrl && `${image.thumbUrl} 400w`, image.smUrl && `${image.smUrl} 640w`, image.url && `${image.url} 1000w`]
        .filter(Boolean)
        .join(", ")
    : undefined;

  return (
    <div className={cn("group flex flex-col transition-transform duration-300 ease-soft hover:-translate-y-0.5 motion-reduce:transform-none", className)}>
      <Link
        href={`/san-pham/${product.slug}`}
        className="relative block aspect-square overflow-hidden rounded-2xl bg-cream-100 transition-transform duration-200 ease-soft active:scale-[0.99]"
        aria-label={product.name}
      >
        {imgSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imgSrc}
            srcSet={imgSrcSet || undefined}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            alt={image?.alt || product.name}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-soft group-hover:scale-[1.04]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-brand-300">
            <ImageOff className="h-8 w-8" />
          </span>
        )}

        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {off > 0 && (
            <span className="rounded-full bg-blush-500 px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm">
              -{off}%
            </span>
          )}
          {isNew && !soldOut && (
            <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-brand-700 shadow-sm">
              Mới
            </span>
          )}
          {soldOut && (
            <span className="rounded-full bg-ink/75 px-2 py-0.5 text-[11px] font-medium text-white">Hết hàng</span>
          )}
        </div>

        {!soldOut && firstVariant && (
          <div className="absolute bottom-2.5 right-2.5 opacity-100 transition-opacity duration-200 ease-soft md:opacity-0 md:group-hover:opacity-100">
            <QuickAddButton variantId={firstVariant.id} />
          </div>
        )}
      </Link>

      <div className="mt-2.5 flex flex-1 flex-col px-0.5">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-light">{product.category.name}</p>
        <Link
          href={`/san-pham/${product.slug}`}
          className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-ink transition-colors duration-200 hover:text-brand-700"
        >
          {product.name}
        </Link>

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[15px] font-semibold text-brand-700">{formatVND(price)}</span>
          {off > 0 && <span className="text-xs text-ink-light line-through">{formatVND(original)}</span>}
        </div>

        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-ink-light">
          {product.ratingCount > 0 && (
            <span className="flex items-center gap-0.5">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {product.ratingAvg.toFixed(1)} ({product.ratingCount})
            </span>
          )}
          {product.soldCount > 0 && <span>Đã bán {product.soldCount}</span>}
          {colors.length > 0 && (
            <span className="ml-auto flex items-center gap-1">
              {colors.slice(0, 3).map((c) => (
                <span key={c} className="rounded-full bg-cream-200 px-1.5 py-0.5 text-[10px] text-ink-muted">
                  {c}
                </span>
              ))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

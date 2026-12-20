"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Link2,
  Minus,
  Play,
  Plus,
  Share2,
  ShoppingBag,
  Truck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/cart-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatVND, formatShortDate, percentOff } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface DetailVariant {
  id: string;
  name: string;
  color: string | null;
  size: string | null;
  pattern: string | null;
  sku: string;
  price: number;
  originalPrice: number;
  salePrice: number | null;
  image: string | null;
  stockAvailable: number;
}

export interface DetailImage {
  id: string;
  url: string;
  thumbUrl: string | null;
  smUrl: string | null;
  mdUrl: string | null;
  lgUrl: string | null;
  alt: string | null;
  width: number | null;
  height: number | null;
  isPrimary: boolean;
  lqip: string | null;
  variantId: string | null;
}

export interface DetailVideo {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  title: string | null;
}

interface ProductDetailProps {
  product: {
    id: string;
    name: string;
    slug: string;
    sku: string;
    shortDescription: string | null;
    description: string | null;
    price: number;
    originalPrice: number;
    salePrice: number | null;
    ratingAvg: number;
    ratingCount: number;
    soldCount: number;
    weightGram: number;
    lengthCm: number | null;
    widthCm: number | null;
    heightCm: number | null;
    categoryName: string;
    brandName: string | null;
  };
  variants: DetailVariant[];
  images: DetailImage[];
  videos: DetailVideo[];
  initialFavorited?: boolean;
}

export function ProductDetail({ product, variants, images, videos, initialFavorited = false }: ProductDetailProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const { addItem, loading: cartLoading } = useCart();

  const firstAvailable = variants.find((v) => v.stockAvailable > 0) ?? variants[0];
  const [selected, setSelected] = useState<DetailVariant | undefined>(firstAvailable);
  const [qty, setQty] = useState(1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [favorited, setFavorited] = useState(initialFavorited);
  const [favLoading, setFavLoading] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [adding, setAdding] = useState(false);

  // Ảnh hiển thị: ưu tiên ảnh riêng của phân loại đang chọn
  const galleryImages = useMemo(() => {
    if (!selected) return images;
    const variantImageUrl = selected.image;
    const variantImgs = images.filter((img) => img.variantId === selected.id || (variantImageUrl && img.url === variantImageUrl));
    if (variantImgs.length > 0) return variantImgs;
    return images;
  }, [images, selected]);

  const currentImage = galleryImages[Math.min(activeIndex, Math.max(0, galleryImages.length - 1))];
  const mainVideo = videos[0];

  function selectVariant(v: DetailVariant) {
    setSelected(v);
    setQty(1);
    setShowVideo(false);
    const idx = images.findIndex(
      (img) => img.variantId === v.id || (v.image && img.url === v.image)
    );
    setActiveIndex(idx >= 0 ? idx : 0);
  }

  // Vuốt ảnh trên điện thoại
  const touchStartX = useRef<number | null>(null);
  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 40 || galleryImages.length <= 1) return;
    setShowVideo(false);
    setActiveIndex((i) => (dx < 0 ? (i + 1) % galleryImages.length : (i - 1 + galleryImages.length) % galleryImages.length));
  }

  function onMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    setZoomPos({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  }

  const price = selected ? (selected.salePrice ?? selected.price) : (product.salePrice ?? product.price);
  const original = selected ? selected.originalPrice : product.originalPrice;
  const off = percentOff(price, original);
  const stock = selected?.stockAvailable ?? 0;
  const soldOut = stock <= 0;
  const canBuy = !!selected && !soldOut;

  async function handleAddToCart(silent = false) {
    if (!selected) return;
    if (stock <= 0) {
      toast.error("Phân loại này đã hết hàng");
      return;
    }
    setAdding(true);
    try {
      await addItem(selected.id, qty, { silent });
    } finally {
      setAdding(false);
    }
  }

  async function buyNow() {
    if (!selected || soldOut) return;
    await handleAddToCart(true);
    router.push("/thanh-toan");
  }

  async function toggleFavorite() {
    if (!session?.user) {
      toast.info("Vui lòng đăng nhập để lưu sản phẩm yêu thích");
      router.push(`/dang-nhap?callbackUrl=${encodeURIComponent(`/san-pham/${product.slug}`)}`);
      return;
    }
    setFavLoading(true);
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const json = await res.json();
      if (res.ok) {
        setFavorited(json.favorited);
        toast.success(json.message);
      } else {
        toast.error(json.error || "Không thực hiện được");
      }
    } finally {
      setFavLoading(false);
    }
  }

  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, text: product.shortDescription || product.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Đã copy liên kết sản phẩm");
      }
    } catch {
      // người dùng hủy chia sẻ
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
      {/* ───────── Gallery ───────── */}
      <div className="min-w-0">
        <div
          className="relative aspect-square overflow-hidden rounded-3xl bg-cream-100"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onMouseEnter={() => !showVideo && setZoomed(true)}
          onMouseLeave={() => setZoomed(false)}
          onMouseMove={onMouseMove}
          onClick={() => !showVideo && setZoomed((z) => !z)}
        >
          {showVideo && mainVideo ? (
            <video
              src={mainVideo.url}
              poster={mainVideo.thumbnailUrl || undefined}
              controls
              autoPlay
              playsInline
              preload="metadata"
              className="h-full w-full bg-black object-contain"
            />
          ) : currentImage ? (
            <>
              {currentImage.lqip && (
                <img
                  src={currentImage.lqip}
                  alt=""
                  aria-hidden
                  className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
                />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={zoomed ? currentImage.lgUrl || currentImage.url : currentImage.smUrl || currentImage.url}
                alt={currentImage.alt || product.name}
                width={currentImage.width || undefined}
                height={currentImage.height || undefined}
                loading="eager"
                decoding="async"
                className={cn(
                  "relative h-full w-full object-cover transition-transform duration-200",
                  zoomed && "scale-[1.8] cursor-zoom-out"
                )}
                style={zoomed ? { transformOrigin: `${zoomPos.x}% ${zoomPos.y}%` } : undefined}
                draggable={false}
              />
              {off > 0 && (
                <span className="absolute left-4 top-4 rounded-full bg-blush-500 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
                  -{off}%
                </span>
              )}
              <span className="pointer-events-none absolute bottom-3 right-3 hidden rounded-full bg-white/85 px-3 py-1 text-[11px] text-ink-muted shadow-sm sm:block">
                {zoomed ? "Nhấn để thu nhỏ" : "Di chuột & nhấn để phóng to"}
              </span>
              {!zoomed && galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length);
                    }}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow-sm transition hover:bg-white"
                    aria-label="Ảnh trước"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex((i) => (i + 1) % galleryImages.length);
                    }}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow-sm transition hover:bg-white"
                    aria-label="Ảnh sau"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </>
          ) : (
            <span className="flex h-full w-full items-center justify-center text-sm text-ink-light">
              Chưa có hình ảnh sản phẩm
            </span>
          )}
        </div>

        {/* Thumbnails */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {galleryImages.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => {
                setShowVideo(false);
                setActiveIndex(i);
              }}
              className={cn(
                "h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-cream-50 transition duration-200 ease-soft",
                !showVideo && i === Math.min(activeIndex, galleryImages.length - 1)
                  ? "border-brand-500"
                  : "border-transparent opacity-75 hover:opacity-100"
              )}
              aria-label={`Xem ảnh ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.thumbUrl || img.url} alt={img.alt || `Ảnh ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
          {mainVideo && (
            <button
              type="button"
              onClick={() => setShowVideo(true)}
              className={cn(
                "relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-ink/90 transition duration-200 ease-soft",
                showVideo ? "border-brand-500" : "border-transparent opacity-80 hover:opacity-100"
              )}
              aria-label="Xem video sản phẩm"
            >
              {mainVideo.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mainVideo.thumbnailUrl} alt="Video" loading="lazy" className="h-full w-full object-cover opacity-70" />
              ) : null}
              <span className="absolute inset-0 flex items-center justify-center text-white">
                <Play className="h-5 w-5 fill-white" />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* ───────── Thông tin mua hàng ───────── */}
      <div className="min-w-0 space-y-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-ink-light">
            {product.categoryName}
            {product.brandName ? ` · ${product.brandName}` : ""}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-snug text-ink sm:text-3xl">
            {product.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            <span className="flex items-center gap-1">
              <span className="text-amber-500">★</span>
              {product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : "Chưa có đánh giá"}
              {product.ratingCount > 0 && ` (${product.ratingCount})`}
            </span>
            <span>Đã bán {product.soldCount}</span>
            <span>SKU: {selected?.sku || product.sku}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="font-display text-3xl font-semibold text-brand-700">{formatVND(price)}</span>
          {off > 0 && (
            <>
              <span className="text-base text-ink-light line-through">{formatVND(original)}</span>
              <Badge variant="blush">Tiết kiệm {formatVND(original - price)}</Badge>
            </>
          )}
        </div>

        {product.shortDescription && (
          <p className="text-sm leading-relaxed text-ink-muted">{product.shortDescription}</p>
        )}

        {/* Chọn phân loại */}
        {variants.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink">Phân loại</span>
              {selected && (
                <span className={cn("text-xs", soldOut ? "text-red-500" : "text-ink-muted")}>
                  {soldOut ? "Hết hàng" : `Còn ${stock} sản phẩm`}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {variants.map((v) => {
                const active = v.id === selected?.id;
                const disabled = v.stockAvailable <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => selectVariant(v)}
                    className={cn(
                      "relative flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition duration-200 ease-soft",
                      active
                        ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-200"
                        : "border-cream-300 bg-white text-ink hover:border-brand-300",
                      disabled && "opacity-55"
                    )}
                  >
                    {v.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.image} alt="" className="h-8 w-8 rounded-lg object-cover" />
                    )}
                    <span className="flex flex-col">
                      <span className="font-medium leading-tight">{v.name}</span>
                      <span className="text-[11px] text-ink-muted">
                        {formatVND(v.salePrice ?? v.price)}
                        {disabled ? " · Hết hàng" : ""}
                      </span>
                    </span>
                    {active && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-500 text-white">
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Số lượng */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-ink">Số lượng</span>
          <div className="flex items-center rounded-full border border-cream-300 bg-white">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              className="flex h-9 w-9 items-center justify-center text-ink-muted transition hover:text-ink disabled:opacity-40"
              aria-label="Giảm số lượng"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="number"
              min={1}
              max={Math.max(1, stock)}
              value={qty}
              onChange={(e) => {
                const n = parseInt(e.target.value || "1", 10);
                setQty(Math.min(Math.max(1, isNaN(n) ? 1 : n), Math.max(1, stock)));
              }}
              className="w-10 border-0 bg-transparent text-center text-sm font-medium focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              aria-label="Số lượng"
            />
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
              disabled={qty >= stock}
              className="flex h-9 w-9 items-center justify-center text-ink-muted transition hover:text-ink disabled:opacity-40"
              aria-label="Tăng số lượng"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {stock > 0 && stock <= 5 && (
            <span className="text-xs text-amber-700">Sắp hết hàng – chỉ còn {stock} sản phẩm</span>
          )}
        </div>

        {/* Nút hành động */}
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            type="button"
            size="lg"
            variant="secondary"
            className="flex-1 min-w-[150px]"
            disabled={!canBuy || adding || cartLoading}
            onClick={() => handleAddToCart(false)}
          >
            <ShoppingBag className="mr-1.5 h-4 w-4" />
            {soldOut ? "Hết hàng" : adding ? "Đang thêm..." : "Thêm vào giỏ hàng"}
          </Button>
          <Button
            type="button"
            size="lg"
            className="flex-1 min-w-[130px]"
            disabled={!canBuy || adding}
            onClick={buyNow}
          >
            <Zap className="mr-1.5 h-4 w-4" /> Mua ngay
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-12 w-12 rounded-full"
            onClick={toggleFavorite}
            disabled={favLoading}
            aria-label="Yêu thích"
          >
            <Heart className={cn("h-5 w-5", favorited && "fill-blush-400 text-blush-500")} />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-12 w-12 rounded-full"
            onClick={share}
            aria-label="Chia sẻ sản phẩm"
          >
            <Share2 className="h-5 w-5" />
          </Button>
        </div>

        {/* Quyền lợi */}
        <div className="space-y-2 rounded-2xl border border-cream-300 bg-cream-50 p-4 text-xs text-ink-muted">
          <p className="flex items-center gap-2">
            <Truck className="h-4 w-4 shrink-0 text-brand-500" />
            Giao hàng toàn quốc – miễn phí cho đơn từ 299.000₫. Thanh toán COD hoặc chuyển khoản VietQR.
          </p>
          <p className="flex items-center gap-2">
            <Link2 className="h-4 w-4 shrink-0 text-brand-500" />
            Đổi trả trong 7 ngày nếu sản phẩm lỗi hoặc giao sai mẫu.
          </p>
          {(product.lengthCm || product.widthCm || product.heightCm || product.weightGram > 0) && (
            <p className="text-[11px] text-ink-light">
              Đóng gói: {product.lengthCm ? `${product.lengthCm}×` : ""}
              {product.widthCm ? `${product.widthCm}×` : ""}
              {product.heightCm ? `${product.heightCm} cm` : ""}
              {product.weightGram > 0 ? ` · ${product.weightGram}g` : ""}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Danh sách đánh giá + form gửi đánh giá */
export function ReviewSection({
  productId,
  reviews,
  ratingAvg,
  ratingCount,
}: {
  productId: string;
  reviews: { id: string; customerName: string; rating: number; content: string; adminReply: string | null; createdAt: string }[];
  ratingAvg: number;
  ratingCount: number;
}) {
  const { data: session } = useSession();
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (content.trim().length < 5) {
      toast.error("Nội dung đánh giá tối thiểu 5 ký tự");
      return;
    }
    if (!session?.user && name.trim().length < 2) {
      toast.error("Vui lòng nhập tên hiển thị");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          rating,
          content: content.trim(),
          customerName: session?.user ? undefined : name.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Không gửi được đánh giá");
        return;
      }
      toast.success(json.message);
      setContent("");
      setName("");
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="danh-gia" className="mt-14 scroll-mt-32">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <h2 className="section-title">Đánh giá sản phẩm</h2>
        <div className="flex items-center gap-2 text-sm text-ink-muted">
          <span className="text-lg text-amber-500">★</span>
          <span className="font-semibold text-ink">{ratingAvg > 0 ? ratingAvg.toFixed(1) : "—"}</span>
          <span>/ 5 · {ratingCount} đánh giá</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-cream-300 bg-white px-5 py-10 text-center text-sm text-ink-muted">
              Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên chia sẻ cảm nhận nhé!
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-2xl border border-cream-300 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cream-200 text-xs font-semibold text-brand-700">
                      {r.customerName.charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-ink">{r.customerName}</p>
                      <p className="text-[11px] text-ink-light">{formatShortDate(r.createdAt)}</p>
                    </div>
                  </div>
                  <span className="text-sm text-amber-500" aria-label={`${r.rating} sao`}>
                    {"★".repeat(r.rating)}
                    <span className="text-cream-300">{"★".repeat(5 - r.rating)}</span>
                  </span>
                </div>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-ink-muted">{r.content}</p>
                {r.adminReply && (
                  <div className="mt-3 rounded-xl bg-cream-50 p-3 text-xs leading-relaxed text-ink-muted">
                    <span className="font-semibold text-brand-700">NEA Stationery phản hồi: </span>
                    {r.adminReply}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="h-fit rounded-2xl border border-cream-300 bg-white p-5 shadow-soft lg:sticky lg:top-32">
          <h3 className="font-medium text-ink">Viết đánh giá của bạn</h3>
          {done ? (
            <p className="mt-3 rounded-xl bg-sage-50 p-3 text-sm text-sage-700">
              Cảm ơn bạn! Đánh giá đang chờ duyệt và sẽ sớm hiển thị.
            </p>
          ) : (
            <form onSubmit={submit} className="mt-3 space-y-3">
              <div>
                <span className="text-xs text-ink-muted">Chất lượng sản phẩm</span>
                <div className="mt-1 flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`${n} sao`}
                      className={cn("text-2xl transition", n <= rating ? "text-amber-400" : "text-cream-300 hover:text-amber-200")}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              {!session?.user && (
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tên hiển thị của bạn"
                  maxLength={80}
                  className="flex h-10 w-full rounded-lg border border-input bg-white px-3 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200"
                />
              )}
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Chia sẻ cảm nhận của bạn về sản phẩm..."
                rows={4}
                maxLength={2000}
                className="flex w-full rounded-lg border border-input bg-white px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Đang gửi..." : "Gửi đánh giá"}
              </Button>
              <p className="text-[11px] text-ink-light">Đánh giá sẽ hiển thị sau khi được quản trị viên duyệt.</p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

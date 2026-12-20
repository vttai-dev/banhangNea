"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/cart-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CartView({ freeShipThreshold = 299000 }: { freeShipThreshold?: number }) {
  const { summary, loading, updateItem, removeItem, clearCart, refresh } = useCart();
  const [coupon, setCoupon] = useState(summary.couponCode || "");
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (summary.couponCode && !coupon) setCoupon(summary.couponCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary.couponCode]);

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = coupon.trim();
    if (!code) {
      await refresh({ coupon: "" });
      return;
    }
    setApplying(true);
    try {
      await refresh({ coupon: code });
      // fetchSummary sẽ cập nhật couponMessage vào summary – thông báo sau khi có kết quả
    } finally {
      setApplying(false);
    }
  }

  // Hiển thị toast khi kết quả mã giảm giá thay đổi
  const [lastMsg, setLastMsg] = useState("");
  useEffect(() => {
    if (!summary.couponCode) {
      setLastMsg("");
      return;
    }
    if (summary.couponMessage && summary.couponMessage !== lastMsg) {
      setLastMsg(summary.couponMessage);
      if (summary.couponValid) toast.success(summary.couponMessage);
      else toast.error(summary.couponMessage);
    }
  }, [summary.couponCode, summary.couponValid, summary.couponMessage, lastMsg]);

  if (summary.lines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-cream-300 bg-white px-6 py-16 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-100">
          <ShoppingBag className="h-7 w-7 text-brand-400" />
        </span>
        <h1 className="mt-3 font-display text-xl font-semibold text-ink">Giỏ hàng đang trống</h1>
        <p className="mt-1 max-w-sm text-sm text-ink-muted">
          Hãy chọn vài món văn phòng phẩm xinh xắn để bắt đầu đơn hàng của bạn nhé!
        </p>
        <Button asChild className="mt-4"><Link href="/san-pham">Khám phá sản phẩm</Link></Button>
      </div>
    );
  }

  const afterTier = summary.subtotal - summary.tierDiscount;
  const remainingForFreeShip = Math.max(0, freeShipThreshold - afterTier);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {summary.issues.length > 0 && (
          <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
            {summary.issues.map((m, i) => (
              <p key={i}>• {m}</p>
            ))}
          </div>
        )}

        {summary.lines.map((line) => (
          <Card key={line.variantId} className="flex gap-3 p-3 sm:gap-4 sm:p-4">
            <Link
              href={`/san-pham/${line.productSlug}`}
              className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-cream-100 sm:h-24 sm:w-24"
            >
              {line.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={line.image} alt={line.productName} className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-brand-300"><ShoppingBag className="h-6 w-6" /></span>
              )}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/san-pham/${line.productSlug}`} className="line-clamp-2 text-sm font-medium leading-snug text-ink hover:text-brand-700">
                    {line.productName}
                  </Link>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {line.variantName} · SKU {line.sku}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-light">
                    Đơn giá: {formatVND(line.unitPrice)}
                    {line.originalUnitPrice > line.unitPrice && (
                      <span className="ml-1.5 line-through">{formatVND(line.originalUnitPrice)}</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(line.variantId)}
                  className="rounded-lg p-1.5 text-ink-light transition hover:bg-red-50 hover:text-red-500"
                  aria-label="Xóa sản phẩm"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                <div className="flex items-center rounded-full border border-cream-300 bg-white">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => updateItem(line.variantId, line.quantity - 1)}
                    className="flex h-8 w-8 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                    aria-label="Giảm số lượng"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-medium">{line.quantity}</span>
                  <button
                    type="button"
                    disabled={loading || line.quantity >= line.stockAvailable}
                    onClick={() => updateItem(line.variantId, line.quantity + 1)}
                    className="flex h-8 w-8 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                    aria-label="Tăng số lượng"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="text-base font-semibold text-brand-700">{formatVND(line.lineTotal)}</span>
              </div>
            </div>
          </Card>
        ))}

        <div className="flex items-center justify-between pt-1">
          <Link href="/san-pham" className="text-sm font-medium text-brand-700 hover:underline">
            ← Tiếp tục mua sắm
          </Link>
          <button
            type="button"
            onClick={() => {
              if (confirm("Xóa toàn bộ sản phẩm trong giỏ hàng?")) clearCart();
            }}
            className="text-xs text-ink-muted hover:text-red-500"
          >
            Xóa toàn bộ giỏ hàng
          </button>
        </div>
      </div>

      {/* Tóm tắt đơn hàng */}
      <div className="h-fit space-y-4 lg:sticky lg:top-32">
        <Card className="space-y-3 p-5">
          <h2 className="font-display text-lg font-semibold text-ink">Tóm tắt đơn hàng</h2>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-ink-muted">
              <span>Tạm tính ({summary.totalQty} sản phẩm)</span>
              <span className="font-medium text-ink">{formatVND(summary.subtotal)}</span>
            </div>
            {summary.tierDiscount > 0 && (
              <div className="flex justify-between text-sage-700">
                <span>
                  Mua nhiều giảm giá{summary.tierPercent ? ` (-${summary.tierPercent}%)` : ""}
                </span>
                <span>-{formatVND(summary.tierDiscount)}</span>
              </div>
            )}
            {summary.couponDiscount > 0 && (
              <div className="flex justify-between text-blush-500">
                <span>Mã giảm giá {summary.couponCode}</span>
                <span>-{formatVND(summary.couponDiscount)}</span>
              </div>
            )}
            {summary.couponValid && summary.shippingDiscount > 0 && (
              <div className="flex justify-between text-sage-700">
                <span>Miễn phí vận chuyển ({summary.couponCode})</span>
                <span>-{formatVND(summary.shippingDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-ink-muted">
              <span>Phí vận chuyển</span>
              <span className="text-xs italic">Tính ở bước thanh toán</span>
            </div>
          </div>

          <div className="border-t border-cream-200 pt-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-ink-muted">Tổng cộng</span>
              <span className="font-display text-2xl font-semibold text-brand-700">
                {formatVND(afterTier - summary.couponDiscount)}
              </span>
            </div>
            <p className="mt-0.5 text-right text-[11px] text-ink-light">Chưa bao gồm phí vận chuyển</p>
          </div>

          {/* Mã giảm giá */}
          <form onSubmit={applyCoupon} className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-ink">
              <Tag className="h-3.5 w-3.5 text-brand-500" /> Mã giảm giá
            </label>
            <div className="flex gap-2">
              <Input
                value={coupon}
                onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                placeholder="Nhập mã, vd: NEA10"
                className="h-9 uppercase"
                maxLength={40}
              />
              {summary.couponCode && summary.couponValid ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={() => {
                    setCoupon("");
                    refresh({ coupon: "" });
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button type="submit" size="sm" className="h-9" disabled={applying || !coupon.trim()}>
                  {applying ? "..." : "Áp dụng"}
                </Button>
              )}
            </div>
            {summary.couponCode && summary.couponMessage && (
              <p className={cn("text-xs", summary.couponValid ? "text-sage-700" : "text-red-500")}>
                {summary.couponMessage}
              </p>
            )}
          </form>

          <Button asChild size="lg" className="w-full">
            <Link href="/thanh-toan">Tiến hành thanh toán</Link>
          </Button>

          {remainingForFreeShip > 0 ? (
            <p className="flex items-start gap-1.5 rounded-xl bg-cream-100 p-3 text-xs text-ink-muted">
              <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
              Mua thêm {formatVND(remainingForFreeShip)} để được miễn phí vận chuyển.
            </p>
          ) : (
            <p className="flex items-start gap-1.5 rounded-xl bg-sage-50 p-3 text-xs text-sage-700">
              <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Đơn hàng của bạn đủ điều kiện miễn phí vận chuyển!
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

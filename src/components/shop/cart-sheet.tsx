"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/components/cart-provider";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CartSheet() {
  const { summary, open, setOpen, updateItem, removeItem, loading } = useCart();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="p-0">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-brand-500" />
            Giỏ hàng của bạn
            {summary.totalQty > 0 && (
              <span className="rounded-full bg-cream-200 px-2 py-0.5 text-xs font-medium text-brand-800">
                {summary.totalQty} sản phẩm
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        {summary.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-100">
              <ShoppingBag className="h-7 w-7 text-brand-400" />
            </span>
            <p className="font-medium text-ink">Giỏ hàng đang trống</p>
            <p className="text-sm text-ink-muted">Ghé thăm các sản phẩm xinh xắn của NEA nhé!</p>
            <Button asChild onClick={() => setOpen(false)} className="mt-2">
              <Link href="/san-pham">Khám phá sản phẩm</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {summary.lines.map((line) => (
                <div key={line.variantId} className="flex gap-3 rounded-xl border border-cream-200 bg-cream-50/60 p-3">
                  <Link
                    href={`/san-pham/${line.productSlug}`}
                    onClick={() => setOpen(false)}
                    className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white"
                  >
                    {line.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={line.image} alt={line.productName} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-brand-300">
                        <ShoppingBag className="h-5 w-5" />
                      </span>
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium leading-snug text-ink">{line.productName}</p>
                    <p className="text-xs text-ink-muted">{line.variantName}</p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-full border border-cream-300 bg-white">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => updateItem(line.variantId, line.quantity - 1)}
                          className="flex h-7 w-7 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                          aria-label="Giảm số lượng"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-medium">{line.quantity}</span>
                        <button
                          type="button"
                          disabled={loading || line.quantity >= line.stockAvailable}
                          onClick={() => updateItem(line.variantId, line.quantity + 1)}
                          className="flex h-7 w-7 items-center justify-center text-ink-muted hover:text-ink disabled:opacity-40"
                          aria-label="Tăng số lượng"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-brand-700">{formatVND(line.lineTotal)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(line.variantId)}
                    className="self-start rounded p-1 text-ink-light transition hover:bg-red-50 hover:text-red-500"
                    aria-label="Xóa sản phẩm"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t border-cream-200 bg-white p-5">
              {summary.tierDiscount > 0 && (
                <div className="flex items-center justify-between text-sm text-sage-700">
                  <span>Giảm mua nhiều ({summary.tierPercent}%)</span>
                  <span>-{formatVND(summary.tierDiscount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-muted">Tạm tính</span>
                <span className="font-display text-xl font-semibold text-ink">
                  {formatVND(summary.subtotal - summary.tierDiscount)}
                </span>
              </div>
              <p className={cn("text-xs", summary.freeShip ? "text-sage-600" : "text-ink-muted")}>
                {summary.freeShip
                  ? "🎉 Đơn hàng được miễn phí vận chuyển!"
                  : "Phí vận chuyển sẽ được tính ở bước thanh toán."}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" asChild onClick={() => setOpen(false)}>
                  <Link href="/gio-hang">Xem giỏ hàng</Link>
                </Button>
                <Button asChild onClick={() => setOpen(false)}>
                  <Link href="/thanh-toan">Thanh toán</Link>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

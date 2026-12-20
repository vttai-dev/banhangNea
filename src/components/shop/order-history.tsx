"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateTime, formatVND, orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface AccountOrder {
  id: string;
  code: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  createdAt: string;
  items: { id: string; productName: string; variantName: string; image: string | null; quantity: number; lineTotal: number; slug: string | null }[];
}

export function OrderHistory() {
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/account/orders")
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((json) => setOrders(json.orders || []))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-cream-100" />
        ))}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cream-300 bg-white px-6 py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream-100">
          <Package className="h-6 w-6 text-brand-400" />
        </span>
        <p className="mt-3 font-medium text-ink">Bạn chưa có đơn hàng nào</p>
        <p className="mt-1 text-sm text-ink-muted">Các đơn hàng đã đặt bằng tài khoản này sẽ hiển thị tại đây.</p>
        <Button asChild className="mt-4"><Link href="/san-pham">Khám phá sản phẩm</Link></Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="section-title">Lịch sử mua hàng</h1>
      <p className="mb-4 mt-1 text-sm text-ink-muted">Bạn có {orders.length} đơn hàng.</p>
      <div className="space-y-3">
        {orders.map((o) => (
          <Card key={o.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Link href={`/don-hang/${o.code}`} className="font-display text-base font-semibold text-ink hover:text-brand-700">
                  {o.code}
                </Link>
                <p className="text-xs text-ink-muted">
                  {formatDateTime(o.createdAt)} · {paymentMethodLabel(o.paymentMethod)} · {paymentStatusLabel(o.paymentStatus)}
                </p>
              </div>
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium",
                  ["CANCELLED", "RETURNED", "REFUNDED"].includes(o.status)
                    ? "bg-red-100 text-red-700"
                    : ["DELIVERED", "COMPLETED"].includes(o.status)
                      ? "bg-sage-100 text-sage-700"
                      : "bg-brand-100 text-brand-800"
                )}
              >
                {orderStatusLabel(o.status)}
              </span>
            </div>

            <div className="mt-3 flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {o.items.map((item) => (
                <div key={item.id} className="flex w-56 shrink-0 items-center gap-2.5 rounded-xl bg-cream-50 p-2">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.productName} className="h-full w-full object-cover" loading="lazy" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-xs font-medium text-ink">{item.productName}</p>
                    <p className="text-[11px] text-ink-muted">{item.variantName} × {item.quantity}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-cream-200 pt-3">
              <span className="text-xs text-ink-muted">Tổng tiền</span>
              <div className="flex items-center gap-3">
                <span className="font-semibold text-brand-700">{formatVND(o.total)}</span>
                <Button asChild size="sm" variant="outline">
                  <Link href={`/don-hang/${o.code}`}>Xem chi tiết</Link>
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

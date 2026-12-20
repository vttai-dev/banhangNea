"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, PackageSearch, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime, formatVND, orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface LookupOrder {
  code: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number | string;
  createdAt: string;
  shippingName: string;
  items: { id: string; productName: string; variantName: string; quantity: number; lineTotal: number | string; image: string | null }[];
}

export function LookupForm() {
  const [orderCode, setOrderCode] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<LookupOrder | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setOrder(null);
    if (!orderCode.trim() || !phone.trim()) {
      setError("Vui lòng nhập mã đơn hàng và số điện thoại");
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ code: orderCode.trim().toUpperCase(), phone: phone.trim() });
      const res = await fetch(`/api/orders/lookup?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Không tìm thấy đơn hàng");
        return;
      }
      setOrder(json.order);
    } catch {
      setError("Không kết nối được máy chủ, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
      <Card className="h-fit p-5">
        <h1 className="font-display text-xl font-semibold text-ink">Tra cứu đơn hàng</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Nhập mã đơn hàng (ví dụ <b>NEA261220ABCDE</b>) và số điện thoại đã đặt hàng để xem trạng thái đơn.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3.5" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="orderCode">Mã đơn hàng</Label>
            <Input
              id="orderCode"
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
              placeholder="NEA..."
              maxLength={40}
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Số điện thoại đặt hàng</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0901234567"
              inputMode="tel"
              maxLength={15}
              autoComplete="tel"
            />
          </div>
          {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600" role="alert">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Search className="mr-1.5 h-4 w-4" />}
            {loading ? "Đang tra cứu..." : "Tra cứu đơn hàng"}
          </Button>
        </form>
        <p className="mt-3 text-xs text-ink-light">
          Không nhớ mã đơn? Hãy kiểm tra tin nhắn/email xác nhận hoặc liên hệ hotline của cửa hàng.
        </p>
      </Card>

      <div>
        {order ? (
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-ink-muted">Mã đơn hàng</p>
                <h2 className="font-display text-xl font-semibold text-ink">{order.code}</h2>
                <p className="text-xs text-ink-muted">Đặt lúc {formatDateTime(order.createdAt)} · {order.shippingName}</p>
              </div>
              <div className="text-right">
                <span
                  className={cn(
                    "inline-block rounded-full px-3 py-1 text-xs font-medium",
                    ["CANCELLED", "RETURNED", "REFUNDED"].includes(order.status)
                      ? "bg-red-100 text-red-700"
                      : ["DELIVERED", "COMPLETED"].includes(order.status)
                        ? "bg-sage-100 text-sage-700"
                        : "bg-brand-100 text-brand-800"
                  )}
                >
                  {orderStatusLabel(order.status)}
                </span>
                <p className="mt-1 text-xs text-ink-muted">{paymentMethodLabel(order.paymentMethod)}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-2 rounded-xl bg-cream-50 p-3 text-xs text-ink-muted sm:grid-cols-2">
              <p>Thanh toán: <b className="text-ink">{paymentStatusLabel(order.paymentStatus)}</b></p>
              <p className="sm:text-right">Tổng tiền: <b className="text-brand-700">{formatVND(order.total)}</b></p>
            </div>

            <div className="mt-4 space-y-2.5">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 text-sm">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.productName} className="h-full w-full object-cover" loading="lazy" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-medium text-ink">{item.productName}</p>
                    <p className="text-xs text-ink-muted">{item.variantName} × {item.quantity}</p>
                  </div>
                  <span className="text-sm font-semibold text-ink">{formatVND(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild>
                <Link href={`/don-hang/${order.code}`}>Xem chi tiết & thanh toán</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/lien-he">Cần hỗ trợ?</Link>
              </Button>
            </div>
          </Card>
        ) : (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-cream-300 bg-white px-6 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream-100">
              <PackageSearch className="h-6 w-6 text-brand-400" />
            </span>
            <p className="mt-3 text-sm font-medium text-ink">Thông tin đơn hàng sẽ hiển thị tại đây</p>
            <p className="mt-1 max-w-xs text-xs text-ink-muted">
              Mỗi đơn hàng đều có mã riêng gửi kèm sau khi đặt hàng thành công. Bạn cũng có thể xem lại trong mục Lịch sử mua hàng nếu đã đăng nhập.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

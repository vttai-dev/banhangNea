"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Banknote, Building2, Check, CreditCard, Loader2, MapPin, ShieldCheck, Tag, Truck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/cart-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROVINCES } from "@/lib/provinces";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface PaymentOption {
  method: "COD" | "BANK_TRANSFER" | "PAYOS" | "VNPAY" | "MOMO" | "ZALOPAY";
  label: string;
  description: string;
  note?: string;
}

interface ShippingQuote {
  fee: number;
  originalFee: number;
  freeShip: boolean;
  shippingDiscount: number;
  estimatedDelivery: string;
}

export function CheckoutForm({ paymentOptions }: { paymentOptions: PaymentOption[] }) {
  const router = useRouter();
  const { data: session } = useSession();
  const { summary, refresh, loading: cartLoading } = useCart();

  const [form, setForm] = useState({
    shippingName: "",
    shippingPhone: "",
    shippingEmail: "",
    province: "",
    district: "",
    ward: "",
    shippingAddress: "",
    note: "",
  });
  const [coupon, setCoupon] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentOption["method"]>(paymentOptions[0]?.method ?? "COD");
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const items = useMemo(
    () => summary.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
    [summary.lines]
  );

  // Nạp sẵn thông tin người dùng đã đăng nhập
  useEffect(() => {
    if (!session?.user) return;
    setForm((f) => ({
      ...f,
      shippingName: f.shippingName || session.user?.name || "",
      shippingEmail: f.shippingEmail || session.user?.email || "",
    }));
    fetch("/api/account/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.user?.phone) setForm((f) => ({ ...f, shippingPhone: f.shippingPhone || json.user.phone }));
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  useEffect(() => {
    if (summary.couponCode) setCoupon(summary.couponCode);
  }, [summary.couponCode]);

  // Tính phí vận chuyển khi chọn tỉnh/thành
  useEffect(() => {
    if (!form.province || items.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuoting(true);
    fetch("/api/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ province: form.province, items }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setQuote(json.quote || null);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setQuoting(false));
    return () => {
      cancelled = true;
    };
  }, [form.province, items]);

  const afterTier = summary.subtotal - summary.tierDiscount;
  const shippingFee = quote ? (summary.couponValid && summary.shippingDiscount > 0 ? 0 : quote.fee) : summary.shippingFee;
  const shippingOriginal = quote ? quote.originalFee : summary.shippingOriginalFee;
  const shippingFree = quote ? quote.freeShip : summary.freeShip;
  const estimatedDelivery = quote?.estimatedDelivery || summary.estimatedDelivery || "2 – 5 ngày làm việc";
  const total = Math.max(0, afterTier - summary.couponDiscount + shippingFee);

  // Phí ship đã được tính lại ở server khi tạo đơn – ở đây chỉ hiển thị dự kiến
  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function applyCoupon() {
    const code = coupon.trim().toUpperCase();
    setApplyingCoupon(true);
    try {
      await refresh({ coupon: code, province: form.province || undefined });
    } finally {
      setApplyingCoupon(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (summary.lines.length === 0) {
      setError("Giỏ hàng đang trống");
      return;
    }
    if (!form.shippingName.trim() || form.shippingName.trim().length < 2) return setError("Vui lòng nhập họ tên người nhận");
    if (!/^(0|\+84)\d{9,10}$/.test(form.shippingPhone.trim())) return setError("Số điện thoại không hợp lệ");
    if (!form.province) return setError("Vui lòng chọn tỉnh/thành phố");
    if (!form.district.trim()) return setError("Vui lòng nhập quận/huyện");
    if (!form.ward.trim()) return setError("Vui lòng nhập phường/xã");
    if (form.shippingAddress.trim().length < 3) return setError("Vui lòng nhập địa chỉ cụ thể");
    if (form.shippingEmail && !/^\S+@\S+\.\S+$/.test(form.shippingEmail.trim())) return setError("Email không hợp lệ");

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          couponCode: summary.couponCode || coupon.trim().toUpperCase() || undefined,
          shippingName: form.shippingName.trim(),
          shippingPhone: form.shippingPhone.trim(),
          shippingEmail: form.shippingEmail.trim() || undefined,
          shippingProvince: form.province,
          shippingProvinceCode: PROVINCES.find((p) => p.name === form.province)?.code,
          shippingDistrict: form.district.trim(),
          shippingWard: form.ward.trim(),
          shippingAddress: form.shippingAddress.trim(),
          note: form.note.trim() || undefined,
          paymentMethod,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json.error || "Không tạo được đơn hàng, vui lòng thử lại";
        setError(msg);
        toast.error(msg);
        return;
      }

      toast.success("Đặt hàng thành công!");
      await refresh({ coupon: "" });

      if (json.checkoutUrl && paymentMethod !== "BANK_TRANSFER" && paymentMethod !== "COD") {
        window.location.href = json.checkoutUrl as string;
      } else {
        router.push(`/don-hang/${json.orderCode}`);
      }
    } catch {
      setError("Không kết nối được máy chủ, vui lòng thử lại");
    } finally {
      setSubmitting(false);
    }
  }

  if (summary.lines.length === 0 && !cartLoading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-cream-300 bg-white px-6 py-16 text-center">
        <h1 className="font-display text-xl font-semibold text-ink">Giỏ hàng đang trống</h1>
        <p className="mt-1 text-sm text-ink-muted">Bạn cần thêm sản phẩm vào giỏ trước khi thanh toán.</p>
        <Button asChild className="mt-4"><Link href="/san-pham">Khám phá sản phẩm</Link></Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_380px]" noValidate>
      <div className="space-y-5">
        {/* Thông tin người nhận */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">1</span>
              Thông tin người nhận
            </h2>
            {!session?.user && (
              <Link href={`/dang-nhap?callbackUrl=${encodeURIComponent("/thanh-toan")}`} className="text-xs font-medium text-brand-700 hover:underline">
                Đã có tài khoản? Đăng nhập
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="shippingName">Họ và tên *</Label>
              <Input id="shippingName" value={form.shippingName} onChange={(e) => update("shippingName", e.target.value)} placeholder="Nguyễn Minh Anh" autoComplete="name" required maxLength={80} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shippingPhone">Số điện thoại *</Label>
              <Input id="shippingPhone" value={form.shippingPhone} onChange={(e) => update("shippingPhone", e.target.value)} placeholder="0901234567" inputMode="tel" autoComplete="tel" required maxLength={15} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="shippingEmail">Email (không bắt buộc – nhận thông tin đơn hàng)</Label>
              <Input id="shippingEmail" type="email" value={form.shippingEmail} onChange={(e) => update("shippingEmail", e.target.value)} placeholder="ban@email.com" autoComplete="email" maxLength={100} />
            </div>
          </div>
        </Card>

        {/* Địa chỉ giao hàng */}
        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">2</span>
            Địa chỉ giao hàng
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Tỉnh / Thành phố *</Label>
              <Select value={form.province} onValueChange={(v) => update("province", v)}>
                <SelectTrigger><SelectValue placeholder="Chọn tỉnh/thành" /></SelectTrigger>
                <SelectContent>
                  {PROVINCES.map((p) => (
                    <SelectItem key={p.code} value={p.name}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="district">Quận / Huyện *</Label>
              <Input id="district" value={form.district} onChange={(e) => update("district", e.target.value)} placeholder="VD: Quận 1" maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ward">Phường / Xã *</Label>
              <Input id="ward" value={form.ward} onChange={(e) => update("ward", e.target.value)} placeholder="VD: Phường Bến Nghé" maxLength={100} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="shippingAddress">Địa chỉ cụ thể (số nhà, tên đường, tòa nhà...) *</Label>
              <Input id="shippingAddress" value={form.shippingAddress} onChange={(e) => update("shippingAddress", e.target.value)} placeholder="VD: 123 Lê Lợi, Tòa nhà ABC" autoComplete="street-address" maxLength={200} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="note">Ghi chú cho cửa hàng (không bắt buộc)</Label>
              <Textarea id="note" value={form.note} onChange={(e) => update("note", e.target.value)} placeholder="VD: Giao giờ hành chính, gọi trước khi giao..." maxLength={500} rows={3} />
            </div>
          </div>

          {/* Phí vận chuyển dự kiến */}
          {form.province && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
              {quoting ? (
                <span className="flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tính phí vận chuyển...</span>
              ) : quote ? (
                <span>
                  {quote.freeShip ? (
                    <b className="text-sage-700">Miễn phí vận chuyển</b>
                  ) : (
                    <>
                      Phí vận chuyển dự kiến: <b className="text-ink">{formatVND(quote.fee)}</b>
                      {quote.originalFee > quote.fee && <span className="ml-1 line-through">{formatVND(quote.originalFee)}</span>}
                    </>
                  )}{" "}
                  · Thời gian giao hàng dự kiến: {quote.estimatedDelivery}
                </span>
              ) : (
                <span>Phí vận chuyển sẽ được tính theo khu vực và khối lượng đơn hàng.</span>
              )}
            </div>
          )}
        </Card>

        {/* Mã giảm giá */}
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">3</span>
            Mã giảm giá
          </h2>
          <div className="flex gap-2">
            <Input
              value={coupon}
              onChange={(e) => setCoupon(e.target.value.toUpperCase())}
              placeholder="Nhập mã giảm giá (nếu có)"
              className="uppercase"
              maxLength={40}
            />
            <Button type="button" variant="outline" onClick={applyCoupon} disabled={applyingCoupon || cartLoading}>
              {applyingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : <Tag className="mr-1 h-4 w-4" />}
              Áp dụng
            </Button>
          </div>
          {summary.couponCode && summary.couponMessage && (
            <p className={cn("mt-2 text-xs", summary.couponValid ? "text-sage-700" : "text-red-500")}>
              {summary.couponMessage}
            </p>
          )}
        </Card>

        {/* Phương thức thanh toán */}
        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">4</span>
            Phương thức thanh toán
          </h2>
          <div className="space-y-2.5">
            {paymentOptions.map((opt) => {
              const active = paymentMethod === opt.method;
              const Icon =
                opt.method === "COD" ? Banknote : opt.method === "BANK_TRANSFER" ? Building2 : opt.method === "PAYOS" ? Wallet : CreditCard;
              return (
                <label
                  key={opt.method}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition",
                    active ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200" : "border-cream-300 bg-white hover:border-brand-300"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={opt.method}
                    checked={active}
                    onChange={() => setPaymentMethod(opt.method)}
                    className="mt-1 h-4 w-4 accent-[#A98B6F]"
                  />
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-100 text-brand-600">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{opt.label}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">{opt.description}</span>
                    {opt.note && <span className="mt-1 block text-[11px] text-amber-700">{opt.note}</span>}
                  </span>
                  {active && <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />}
                </label>
              );
            })}
            {paymentOptions.length === 0 && (
              <p className="text-sm text-red-500">Hiện chưa có phương thức thanh toán nào được kích hoạt. Vui lòng liên hệ cửa hàng.</p>
            )}
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[11px] text-ink-light">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Chúng tôi không lưu thông tin thẻ ngân hàng của bạn. Giao dịch trực tuyến được xử lý tại cổng thanh toán và chỉ xác nhận qua webhook có xác thực chữ ký.
          </p>
        </Card>
      </div>

      {/* Tóm tắt đơn hàng */}
      <div className="h-fit space-y-4 lg:sticky lg:top-32">
        <Card className="p-5">
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Đơn hàng của bạn ({summary.totalQty} sản phẩm)</h2>
          <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
            {summary.lines.map((line) => (
              <div key={line.variantId} className="flex gap-2.5">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                  {line.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={line.image} alt={line.productName} className="h-full w-full object-cover" loading="lazy" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-xs font-medium text-ink">{line.productName}</p>
                  <p className="text-[11px] text-ink-muted">{line.variantName} × {line.quantity}</p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-ink">{formatVND(line.lineTotal)}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-2 border-t border-cream-200 pt-3 text-sm">
            <div className="flex justify-between text-ink-muted">
              <span>Tạm tính</span>
              <span className="text-ink">{formatVND(summary.subtotal)}</span>
            </div>
            {summary.tierDiscount > 0 && (
              <div className="flex justify-between text-sage-700">
                <span>Mua nhiều giảm giá ({summary.tierPercent}%)</span>
                <span>-{formatVND(summary.tierDiscount)}</span>
              </div>
            )}
            {summary.couponDiscount > 0 && (
              <div className="flex justify-between text-blush-500">
                <span>Mã {summary.couponCode}</span>
                <span>-{formatVND(summary.couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-ink-muted">
              <span>Phí vận chuyển</span>
              <span>
                {!form.province ? (
                  <span className="text-xs italic">Chọn tỉnh/thành để tính</span>
                ) : quoting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : shippingFee === 0 ? (
                  <span className="font-medium text-sage-700">
                    Miễn phí
                    {shippingOriginal > 0 && <span className="ml-1.5 text-xs font-normal text-ink-light line-through">{formatVND(shippingOriginal)}</span>}
                  </span>
                ) : (
                  formatVND(shippingFee)
                )}
              </span>
            </div>
            {shippingFree && <p className="text-right text-[11px] text-sage-600">Đơn hàng được miễn phí vận chuyển 🎉</p>}
            <div className="flex items-baseline justify-between border-t border-cream-200 pt-3">
              <span className="font-medium text-ink">Tổng cộng</span>
              <span className="font-display text-2xl font-semibold text-brand-700">{formatVND(total)}</span>
            </div>
            <p className="flex items-center gap-1 text-[11px] text-ink-light">
              <MapPin className="h-3 w-3" /> Giao hàng dự kiến: {estimatedDelivery}
            </p>
          </div>

          {error && (
            <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-600" role="alert">{error}</p>
          )}

          <Button type="submit" size="lg" className="mt-4 w-full" disabled={submitting || cartLoading || paymentOptions.length === 0}>
            {submitting ? (
              <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Đang xử lý đơn hàng...</>
            ) : (
              "Đặt hàng"
            )}
          </Button>
          <p className="mt-2 text-center text-[11px] text-ink-light">
            Bằng việc đặt hàng, bạn đồng ý với{" "}
            <Link href="/chinh-sach/chinh-sach-bao-mat" className="underline hover:text-brand-700">chính sách bảo mật</Link>{" "}
            và{" "}
            <Link href="/chinh-sach/chinh-sach-doi-tra" className="underline hover:text-brand-700">chính sách đổi trả</Link>.
          </p>
        </Card>
      </div>
    </form>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Landmark, Loader2, Plus, Save, Settings2, ShieldAlert, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatVND } from "@/lib/format";

interface RegionFee { label: string; keywords: string[]; fee: number }

interface SettingsData {
  store: { name: string };
  bank: { bankCode: string; bankName: string; accountNumber: string; accountName: string; vietqrEnabled: boolean };
  shipping: {
    defaultFee: number; freeShipEnabled: boolean; freeShipThreshold: number; per500gFee: number;
    baseWeightGram: number; estimatedDelivery: string; returnPolicyDays: number; regionFees: RegionFee[];
  };
  payment: {
    codEnabled: boolean; codMaxAmount: number; bankTransferEnabled: boolean; payosEnabled: boolean;
    vnpayEnabled: boolean; momoEnabled: boolean; zalopayEnabled: boolean; paymentExpiryMinutes: number; testModeNotice: string;
  };
  general: { lowStockThreshold: number; maxImageMb: number; maxVideoMb: number; itemsPerPage: number; storeOpen: boolean; maintenanceMessage: string };
  paymentProviders: { id: string; label: string; configured: boolean }[];
  paymentTestMode: boolean;
}

export function SettingsManager() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không tải được cài đặt");
        return;
      }
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save(section: "shipping" | "payment" | "bank" | "general") {
    if (!data) return;
    setSaving(section);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, data: data[section] }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không lưu được cài đặt");
      toast.success(json.message || "Đã lưu cài đặt");
    } finally {
      setSaving(null);
    }
  }

  if (loading || !data) {
    return <div className="flex h-64 items-center justify-center text-ink-muted"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang tải cài đặt...</div>;
  }

  const setShipping = <K extends keyof SettingsData["shipping"]>(k: K, v: SettingsData["shipping"][K]) =>
    setData((d) => (d ? { ...d, shipping: { ...d.shipping, [k]: v } } : d));
  const setPayment = <K extends keyof SettingsData["payment"]>(k: K, v: SettingsData["payment"][K]) =>
    setData((d) => (d ? { ...d, payment: { ...d.payment, [k]: v } } : d));
  const setBank = <K extends keyof SettingsData["bank"]>(k: K, v: SettingsData["bank"][K]) =>
    setData((d) => (d ? { ...d, bank: { ...d.bank, [k]: v } } : d));
  const setGeneral = <K extends keyof SettingsData["general"]>(k: K, v: SettingsData["general"][K]) =>
    setData((d) => (d ? { ...d, general: { ...d.general, [k]: v } } : d));

  function updateRegion(index: number, patch: Partial<RegionFee>) {
    setData((d) => {
      if (!d) return d;
      const regionFees = d.shipping.regionFees.map((r, i) => (i === index ? { ...r, ...patch } : r));
      return { ...d, shipping: { ...d.shipping, regionFees } };
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Cài đặt hệ thống</h1>
        <p className="mt-0.5 text-sm text-ink-muted">Phí vận chuyển, phương thức thanh toán, tài khoản ngân hàng và giới hạn upload. Mọi thay đổi có hiệu lực ngay.</p>
      </div>

      <Tabs defaultValue="shipping">
        <TabsList>
          <TabsTrigger value="shipping"><Truck className="mr-1 h-3.5 w-3.5" /> Vận chuyển</TabsTrigger>
          <TabsTrigger value="payment">Thanh toán</TabsTrigger>
          <TabsTrigger value="bank"><Landmark className="mr-1 h-3.5 w-3.5" /> Ngân hàng</TabsTrigger>
          <TabsTrigger value="general"><Settings2 className="mr-1 h-3.5 w-3.5" /> Hệ thống</TabsTrigger>
        </TabsList>

        {/* ── Vận chuyển ── */}
        <TabsContent value="shipping" className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Phí giao hàng thủ công & theo khu vực / khối lượng</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Phí mặc định (₫)</Label>
                <Input type="number" min={0} step={1000} value={data.shipping.defaultFee} onChange={(e) => setShipping("defaultFee", Number(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label>Miễn phí ship khi đơn đạt (₫)</Label>
                <Input type="number" min={0} step={1000} value={data.shipping.freeShipThreshold} onChange={(e) => setShipping("freeShipThreshold", Number(e.target.value) || 0)} />
              </div>
              <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3">
                <span className="text-sm font-medium">Bật miễn phí vận chuyển theo ngưỡng</span>
                <Switch checked={data.shipping.freeShipEnabled} onCheckedChange={(v) => setShipping("freeShipEnabled", v)} />
              </label>
              <div className="space-y-1.5">
                <Label>Khối lượng cơ bản (g)</Label>
                <Input type="number" min={0} value={data.shipping.baseWeightGram} onChange={(e) => setShipping("baseWeightGram", Number(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label>Phụ phí mỗi 500g vượt mức (₫)</Label>
                <Input type="number" min={0} step={1000} value={data.shipping.per500gFee} onChange={(e) => setShipping("per500gFee", Number(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label>Thời gian giao dự kiến</Label>
                <Input value={data.shipping.estimatedDelivery} onChange={(e) => setShipping("estimatedDelivery", e.target.value)} />
              </div>
            </div>
            <p className="mt-3 rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">
              Công thức: phí khu vực (khớp từ khóa tên tỉnh/thành) + phụ phí khối lượng; miễn phí nếu giá trị đơn (sau giảm mua nhiều) đạt ngưỡng. Hiện dùng Shipping Adapter thủ công, sẵn sàng cắm GHN/GHTK/Viettel Post.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="mb-1 font-display text-lg font-semibold text-ink">Phí theo khu vực</h2>
            <p className="mb-3 text-xs text-ink-muted">Từ khóa khớp với tên tỉnh/thành (không phân biệt dấu). Ví dụ: “Hồ Chí Minh, Hà Nội” — phí 22.000₫.</p>
            <div className="space-y-2.5">
              {data.shipping.regionFees.map((r, i) => (
                <div key={i} className="grid gap-2 rounded-xl border border-cream-200 p-3 sm:grid-cols-[1fr_1.4fr_120px_36px]">
                  <Input value={r.label} onChange={(e) => updateRegion(i, { label: e.target.value })} placeholder="Tên khu vực" className="h-9 text-xs" />
                  <Input value={r.keywords.join(", ")} onChange={(e) => updateRegion(i, { keywords: e.target.value.split(",").map((k) => k.trim()).filter(Boolean) })} placeholder="Từ khóa tỉnh/thành, cách nhau dấu phẩy" className="h-9 text-xs" />
                  <Input type="number" min={0} step={1000} value={r.fee} onChange={(e) => updateRegion(i, { fee: Number(e.target.value) || 0 })} className="h-9 text-xs" />
                  <button type="button" onClick={() => setData((d) => (d ? { ...d, shipping: { ...d.shipping, regionFees: d.shipping.regionFees.filter((_, idx) => idx !== i) } } : d))} className="flex h-9 w-9 items-center justify-center rounded-lg text-red-500 hover:bg-red-50" aria-label="Xóa khu vực">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setShipping("regionFees", [...data.shipping.regionFees, { label: "Khu vực mới", keywords: [], fee: 30000 }])}>
              <Plus className="mr-1 h-4 w-4" /> Thêm khu vực
            </Button>
            <div className="mt-4">
              <Button onClick={() => save("shipping")} disabled={saving === "shipping"}>
                {saving === "shipping" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Lưu cài đặt vận chuyển
              </Button>
            </div>
          </Card>
        </TabsContent>

        {/* ── Thanh toán ── */}
        <TabsContent value="payment" className="space-y-4">
          {data.paymentTestMode && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                <b>PAYMENT_TEST_MODE đang BẬT</b> (chỉ có tác dụng ở môi trường phát triển). Với cổng trực tuyến chưa cấu hình API key, hệ thống tạo giao dịch mô phỏng có đánh dấu <code>isTest</code> và không tính vào doanh thu thật. Tắt biến này trước khi triển khai production.
              </p>
            </div>
          )}
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Phương thức thanh toán</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { key: "codEnabled" as const, label: "Thanh toán khi nhận hàng (COD)", desc: "Luôn khả dụng, thu tiền khi giao." },
                { key: "bankTransferEnabled" as const, label: "Chuyển khoản ngân hàng (VietQR)", desc: "Admin xác nhận thủ công, khách gửi minh chứng." },
                { key: "payosEnabled" as const, label: "payOS (ưu tiên tích hợp)", desc: "Cần PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY." },
                { key: "vnpayEnabled" as const, label: "VNPay", desc: "Cần VNPAY_TMN_CODE, VNPAY_HASH_SECRET." },
                { key: "momoEnabled" as const, label: "Ví MoMo", desc: "Cần MOMO_PARTNER_CODE, MOMO_ACCESS_KEY, MOMO_SECRET_KEY." },
                { key: "zalopayEnabled" as const, label: "ZaloPay", desc: "Cần ZALOPAY_APP_ID, ZALOPAY_KEY1, ZALOPAY_KEY2." },
              ].map((m) => {
                const provider = data.paymentProviders.find((p) => p.id === m.key.replace("Enabled", "").toUpperCase());
                const needsKey = !!provider;
                return (
                  <label key={m.key} className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-cream-200 p-3.5">
                    <span>
                      <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-ink">
                        {m.label}
                        {needsKey && (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${provider!.configured ? "bg-sage-100 text-sage-700" : data.paymentTestMode ? "bg-amber-100 text-amber-800" : "bg-stone-200 text-stone-600"}`}>
                            {provider!.configured ? "Đã cấu hình API key" : data.paymentTestMode ? "Chưa có key – thử nghiệm" : "Chưa cấu hình key"}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-muted">{m.desc}</span>
                    </span>
                    <Switch checked={data.payment[m.key]} onCheckedChange={(v) => setPayment(m.key, v)} />
                  </label>
                );
              })}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Giá trị đơn COD tối đa (₫) – 0 = không giới hạn</Label>
                <Input type="number" min={0} step={50000} value={data.payment.codMaxAmount} onChange={(e) => setPayment("codMaxAmount", Number(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label>Thời gian hết hạn thanh toán (phút)</Label>
                <Input type="number" min={5} max={1440} value={data.payment.paymentExpiryMinutes} onChange={(e) => setPayment("paymentExpiryMinutes", Number(e.target.value) || 30)} />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => save("payment")} disabled={saving === "payment"}>
                {saving === "payment" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Lưu cài đặt thanh toán
              </Button>
              <Button variant="outline" onClick={async () => {
                const res = await fetch("/api/payments/expire", { method: "POST" });
                const json = await res.json().catch(() => ({}));
                if (res.ok) toast.success(json.message || `Đã hủy ${json.expired ?? 0} đơn quá hạn`);
                else toast.error(json.error || "Không chạy được");
              }}>
                Chạy hủy đơn quá hạn ngay
              </Button>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-light">
              API key được khai báo trong file <code>.env</code> (không nhập trên giao diện và không lưu vào DB). Webhook payOS: <code>{"/api/payments/webhook/payos"}</code>. Xem tài liệu <b>docs/PAYMENTS.md</b> để biết cách cấu hình sandbox/production.
            </p>
          </Card>
        </TabsContent>

        {/* ── Ngân hàng ── */}
        <TabsContent value="bank">
          <Card className="p-5">
            <h2 className="mb-1 font-display text-lg font-semibold text-ink">Tài khoản nhận chuyển khoản (VietQR)</h2>
            <p className="mb-4 text-xs text-ink-muted">Thông tin này hiển thị cho khách ở bước thanh toán và trang đơn hàng khi chọn chuyển khoản ngân hàng.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mã ngân hàng VietQR (vd: MB, VCB, ACB, TCB, BIDV, VTB, ICB...)</Label>
                <Input value={data.bank.bankCode} onChange={(e) => setBank("bankCode", e.target.value.toUpperCase())} maxLength={20} />
              </div>
              <div className="space-y-1.5">
                <Label>Tên ngân hàng hiển thị</Label>
                <Input value={data.bank.bankName} onChange={(e) => setBank("bankName", e.target.value)} maxLength={100} />
              </div>
              <div className="space-y-1.5">
                <Label>Số tài khoản</Label>
                <Input value={data.bank.accountNumber} onChange={(e) => setBank("accountNumber", e.target.value)} maxLength={40} />
              </div>
              <div className="space-y-1.5">
                <Label>Chủ tài khoản</Label>
                <Input value={data.bank.accountName} onChange={(e) => setBank("accountName", e.target.value.toUpperCase())} maxLength={100} />
              </div>
              <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3 sm:col-span-2">
                <span>
                  <span className="block text-sm font-medium">Hiển thị mã VietQR (ảnh từ img.vietqr.io)</span>
                  <span className="block text-[11px] text-ink-muted">Ảnh QR được tạo tự động với số tiền và nội dung là mã đơn hàng.</span>
                </span>
                <Switch checked={data.bank.vietqrEnabled} onCheckedChange={(v) => setBank("vietqrEnabled", v)} />
              </label>
            </div>
            {data.bank.bankCode && data.bank.accountNumber && (
              <div className="mt-4 rounded-xl bg-cream-50 p-3">
                <p className="mb-2 text-xs font-medium text-ink">Xem trước mã VietQR (số tiền mẫu {formatVND(150000)}):</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://img.vietqr.io/image/${encodeURIComponent(data.bank.bankCode)}-${encodeURIComponent(data.bank.accountNumber)}-compact2.png?amount=150000&addInfo=NEA%20XEMTRUOC&accountName=${encodeURIComponent(data.bank.accountName)}`}
                  alt="Xem trước VietQR"
                  className="h-40 w-40 rounded-lg bg-white object-contain"
                  loading="lazy"
                />
              </div>
            )}
            <div className="mt-4">
              <Button onClick={() => save("bank")} disabled={saving === "bank"}>
                {saving === "bank" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Lưu tài khoản ngân hàng
              </Button>
            </div>
          </Card>
        </TabsContent>

        {/* ── Hệ thống ── */}
        <TabsContent value="general">
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Hệ thống & Media</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Ngưỡng cảnh báo sắp hết hàng (mặc định)</Label>
                <Input type="number" min={0} value={data.general.lowStockThreshold} onChange={(e) => setGeneral("lowStockThreshold", Number(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label>Dung lượng ảnh thành phẩm tối đa (MB)</Label>
                <Input type="number" min={0.1} max={10} step="0.1" value={data.general.maxImageMb} onChange={(e) => setGeneral("maxImageMb", Number(e.target.value) || 2)} />
                <p className="text-[11px] text-ink-light">Ảnh được nén WebP tự động dưới ngưỡng này (mặc định 2MB).</p>
              </div>
              <div className="space-y-1.5">
                <Label>Dung lượng video tối đa (MB)</Label>
                <Input type="number" min={1} max={500} value={data.general.maxVideoMb} onChange={(e) => setGeneral("maxVideoMb", Number(e.target.value) || 30)} />
                <p className="text-[11px] text-ink-light">Mặc định 30MB, có thể thay đổi tại đây.</p>
              </div>
              <div className="space-y-1.5">
                <Label>Sản phẩm mỗi trang (mặc định)</Label>
                <Input type="number" min={4} max={48} value={data.general.itemsPerPage} onChange={(e) => setGeneral("itemsPerPage", Number(e.target.value) || 12)} />
              </div>
              <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3 sm:col-span-2">
                <span className="text-sm font-medium">Cửa hàng đang mở bán</span>
                <Switch checked={data.general.storeOpen} onCheckedChange={(v) => setGeneral("storeOpen", v)} />
              </label>
            </div>
            <div className="mt-4">
              <Button onClick={() => save("general")} disabled={saving === "general"}>
                {saving === "general" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Lưu cài đặt hệ thống
              </Button>
            </div>
          </Card>

          <Card className="mt-4 p-5 text-xs leading-relaxed text-ink-muted">
            <h3 className="mb-1.5 font-display text-base font-semibold text-ink">Cấu hình biến môi trường (không lưu trong DB)</h3>
            <ul className="list-disc space-y-1 pl-4">
              <li><b>PAYOS_CLIENT_ID / PAYOS_API_KEY / PAYOS_CHECKSUM_KEY</b> – cổng payOS (hỗ trợ sandbox bằng bộ key test).</li>
              <li><b>VNPAY_TMN_CODE / VNPAY_HASH_SECRET / VNPAY_URL</b>; <b>MOMO_*</b>; <b>ZALOPAY_*</b> – các cổng mở rộng.</li>
              <li><b>PAYMENT_TEST_MODE</b> – chỉ bật ở môi trường phát triển để mô phỏng cổng trực tuyến khi chưa có API key.</li>
              <li><b>STORAGE_DRIVER=local|s3</b> + <b>S3_*</b> – Local Storage cho dev, S3-compatible cho production.</li>
              <li><b>CRON_SECRET</b> – bảo vệ endpoint <code>/api/payments/expire</code> khi gọi định kỳ bằng cron.</li>
            </ul>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

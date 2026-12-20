"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  Building2,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";

export interface OrderPaymentData {
  method: string;
  status: string;
  amount: number;
  qrData: string | null;
  transferContent: string | null;
  bankInfo: { bankCode?: string; bankName?: string; accountNumber?: string; accountName?: string } | null;
  checkoutUrl: string | null;
  isTest: boolean;
  proofImageUrl: string | null;
}

interface Props {
  orderCode: string;
  phone: string;
  orderStatus: string;
  payment: OrderPaymentData;
  canCancel: boolean;
  testMode: boolean;
}

export function OrderPaymentPanel({ orderCode, phone, orderStatus, payment, canCancel, testMode }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [proofUrl, setProofUrl] = useState(payment.proofImageUrl);
  const [copied, setCopied] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const isPaid = payment.status === "PAID";
  const isCancelled = orderStatus === "CANCELLED";
  const amount = formatVND(payment.amount);

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      toast.success("Đã copy");
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
    } catch {
      toast.error("Trình duyệt không hỗ trợ copy tự động");
    }
  }

  async function uploadProof(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh minh chứng tối đa 5MB");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("orderCode", orderCode);
      form.append("phone", phone);
      form.append("file", file);
      const res = await fetch("/api/orders/payment-proof", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không gửi được minh chứng");
        return;
      }
      setProofUrl(json.url);
      toast.success(json.message);
      router.refresh();
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function cancelOrder() {
    setCancelling(true);
    try {
      const res = await fetch("/api/orders/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode, phone, reason: cancelReason.trim() || undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không hủy được đơn hàng");
        return;
      }
      toast.success(json.message || "Đã hủy đơn hàng");
      setShowCancel(false);
      router.refresh();
    } finally {
      setCancelling(false);
    }
  }

  function refreshStatus() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 1200);
  }

  return (
    <div className="space-y-4">
      {/* Hướng dẫn thanh toán */}
      {!isPaid && !isCancelled && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5">
          {payment.method === "BANK_TRANSFER" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">Chuyển khoản ngân hàng</h2>
                  <p className="text-xs text-ink-muted">
                    Vui lòng chuyển đúng số tiền và ghi đúng nội dung để cửa hàng xác nhận nhanh.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                {payment.qrData && (
                  <div className="overflow-hidden rounded-xl border border-cream-300 bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={payment.qrData}
                      alt={`Mã VietQR thanh toán đơn ${orderCode}`}
                      className="h-auto w-full rounded-lg object-contain"
                      loading="lazy"
                      width={200}
                      height={200}
                    />
                    <p className="mt-1 text-center text-[10px] text-ink-light">Quét mã bằng app ngân hàng</p>
                  </div>
                )}

                <div className="space-y-2 text-sm">
                  {[
                    { key: "bank", label: "Ngân hàng", value: payment.bankInfo?.bankName || payment.bankInfo?.bankCode || "—" },
                    { key: "acc", label: "Số tài khoản", value: payment.bankInfo?.accountNumber || "—", copyable: true },
                    { key: "name", label: "Chủ tài khoản", value: payment.bankInfo?.accountName || "—" },
                    { key: "amount", label: "Số tiền", value: amount, copyable: true, copyValue: String(payment.amount), strong: true },
                    {
                      key: "content",
                      label: "Nội dung chuyển khoản",
                      value: payment.transferContent || orderCode,
                      copyable: true,
                      strong: true,
                    },
                  ].map((row) => (
                    <div key={row.key} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-light">{row.label}</p>
                        <p className={row.strong ? "truncate font-semibold text-brand-700" : "truncate font-medium text-ink"}>
                          {row.value}
                        </p>
                      </div>
                      {row.copyable && (
                        <button
                          type="button"
                          onClick={() => copy(row.copyValue || row.value, row.key)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cream-100 text-ink-muted transition hover:bg-cream-200"
                          aria-label={`Copy ${row.label}`}
                        >
                          {copied === row.key ? <Check className="h-3.5 w-3.5 text-sage-600" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Gửi minh chứng */}
              <div className="rounded-xl bg-white p-4">
                <p className="text-sm font-medium text-ink">Đã chuyển khoản? Gửi minh chứng để được xác nhận nhanh</p>
                <p className="mt-0.5 text-xs text-ink-muted">Ảnh chụp màn hình chuyển khoản thành công (JPEG/PNG/WebP, tối đa 5MB).</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadProof(f);
                    }}
                  />
                  <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                    {uploading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Upload className="mr-1.5 h-4 w-4" />}
                    {uploading ? "Đang tải lên..." : proofUrl ? "Gửi lại minh chứng" : "Gửi ảnh minh chứng"}
                  </Button>
                  {proofUrl && (
                    <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-brand-700 underline">
                      Xem minh chứng đã gửi
                    </a>
                  )}
                </div>
              </div>

              <p className="text-xs text-ink-muted">
                Sau khi đối chiếu, quản trị viên sẽ xác nhận thanh toán và đơn hàng chuyển sang trạng thái <b>Chờ xác nhận</b>.
              </p>
            </div>
          )}

          {["PAYOS", "VNPAY", "MOMO", "ZALOPAY"].includes(payment.method) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Thanh toán trực tuyến {payment.method === "PAYOS" ? "payOS" : payment.method}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {payment.isTest
                      ? "Giao dịch THỬ NGHIỆM – không ghi nhận doanh thu thật."
                      : "Đơn hàng được xác nhận tự động sau khi cổng thanh toán gửi webhook hợp lệ."}
                  </p>
                </div>
              </div>

              {payment.checkoutUrl ? (
                <Button asChild size="lg">
                  <a href={payment.checkoutUrl}>
                    <ExternalLink className="mr-1.5 h-4 w-4" />
                    {payment.isTest ? "Mở trang mô phỏng thanh toán" : "Tiếp tục thanh toán"}
                  </a>
                </Button>
              ) : (
                <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  Chưa có liên kết thanh toán. Vui lòng bấm “Làm mới trạng thái” hoặc liên hệ hotline để được hỗ trợ.
                </p>
              )}
              {payment.qrData && (
                <div className="w-fit rounded-xl bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={payment.qrData} alt="QR thanh toán" className="h-40 w-40 object-contain" loading="lazy" />
                </div>
              )}
            </div>
          )}

          {payment.method === "COD" && (
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm">
                <Banknote className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Thanh toán khi nhận hàng (COD)</h2>
                <p className="mt-0.5 text-sm text-ink-muted">
                  Bạn sẽ thanh toán <b className="text-ink">{amount}</b> cho nhân viên giao hàng khi nhận được sản phẩm.
                  Vui lòng kiểm tra hàng trước khi thanh toán.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {isPaid && !isCancelled && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-sage-200 bg-sage-50 p-4 text-sm text-sage-700">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <b>Đã xác nhận thanh toán</b>{" "}
            {payment.isTest && <span className="rounded bg-white px-1.5 py-0.5 text-[11px] text-amber-700">Giao dịch thử nghiệm – không tính doanh thu thật</span>}
            <br />
            Cửa hàng đang chuẩn bị hàng cho bạn.
          </p>
        </div>
      )}

      {isCancelled && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <b>Đơn hàng đã bị hủy.</b> Tồn kho đã được hoàn lại. Nếu bạn đã chuyển khoản, cửa hàng sẽ liên hệ hoàn tiền.
          </p>
        </div>
      )}

      {/* Hành động */}
      <div className="flex flex-wrap items-center gap-2">
        {!isCancelled && (
          <Button type="button" variant="outline" size="sm" onClick={refreshStatus} disabled={refreshing}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Làm mới trạng thái
          </Button>
        )}
        {canCancel && !isCancelled && (
          <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setShowCancel((s) => !s)}>
            <AlertTriangle className="mr-1.5 h-3.5 w-3.5" /> Hủy đơn hàng
          </Button>
        )}
        <Button asChild variant="ghost" size="sm" className="ml-auto">
          <Link href="/tra-cuu-don-hang">Tra cứu đơn khác</Link>
        </Button>
      </div>

      {showCancel && canCancel && (
        <div className="rounded-2xl border border-red-200 bg-white p-4">
          <p className="text-sm font-medium text-ink">Bạn có chắc muốn hủy đơn hàng này?</p>
          <p className="mt-1 text-xs text-ink-muted">Tồn kho sẽ được hoàn lại ngay. Nếu đã thanh toán, cửa hàng sẽ liên hệ hoàn tiền.</p>
          <input
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Lý do hủy (không bắt buộc)"
            maxLength={300}
            className="mt-2.5 flex h-9 w-full rounded-lg border border-input bg-white px-3 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
          <div className="mt-2.5 flex gap-2">
            <Button type="button" variant="destructive" size="sm" disabled={cancelling} onClick={cancelOrder}>
              {cancelling ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
              Xác nhận hủy đơn
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowCancel(false)}>
              Không, giữ đơn
            </Button>
          </div>
        </div>
      )}

      {testMode && payment.isTest && !isPaid && !isCancelled && (
        <p className="text-[11px] text-ink-light">
          Đang bật chế độ thử nghiệm thanh toán (PAYMENT_TEST_MODE=true). Giao dịch mô phỏng được đánh dấu riêng và không tính vào doanh thu thật.
        </p>
      )}
    </div>
  );
}

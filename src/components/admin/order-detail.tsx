"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ExternalLink,
  Loader2,
  PackageCheck,
  Printer,
  RefreshCw,
  Save,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDateTime, formatVND, orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface OrderDetailData {
  id: string;
  code: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: string;
  tierDiscount: string;
  couponDiscount: string;
  couponCode: string | null;
  shippingFee: string;
  shippingDiscount: string;
  total: string;
  codAmount: string | null;
  shippingName: string;
  shippingPhone: string;
  shippingEmail: string | null;
  shippingProvince: string;
  shippingDistrict: string;
  shippingWard: string;
  shippingAddress: string;
  note: string | null;
  internalNote: string | null;
  trackingCode: string | null;
  shippingProvider: string | null;
  createdAt: string;
  paidAt: string | null;
  confirmedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  items: {
    id: string; productName: string; variantName: string; sku: string; image: string | null;
    originalUnitPrice: string; unitPrice: string; costPrice: string | null; quantity: number; lineTotal: string;
  }[];
  payment: {
    id: string; method: string; status: string; amount: string; paidAmount: string;
    checkoutUrl: string | null; proofImageUrl: string | null; transferContent: string | null;
    confirmedAt: string | null; isTest: boolean;
    transactions: { id: string; provider: string; type: string; amount: string; status: string; note: string | null; createdAt: string }[];
  } | null;
  shipping: { provider: string; trackingCode: string | null; status: string; shippedAt: string | null; deliveredAt: string | null } | null;
  statusLog: { id: string; fromStatus: string | null; toStatus: string; note: string | null; createdAt: string; createdBy: { name: string } | null }[];
  customer: { id: string; name: string; phone: string; email: string | null; totalSpent: string; orderCount: number; notes: string | null } | null;
}

const ALLOWED: Record<string, string[]> = {
  PENDING_PAYMENT: ["PENDING_CONFIRMATION", "CANCELLED"],
  PENDING_CONFIRMATION: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PACKING", "CANCELLED"],
  PACKING: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DELIVERED", "RETURNED", "CANCELLED"],
  DELIVERED: ["COMPLETED", "RETURNED"],
  COMPLETED: ["RETURNED", "REFUNDED"],
  CANCELLED: ["REFUNDED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};

const TRANSITION_HINT: Record<string, string> = {
  PENDING_CONFIRMATION: "Chuyển sang chờ xác nhận (yêu cầu đã thanh toán)",
  CONFIRMED: "Xác nhận đơn hàng",
  PACKING: "Bắt đầu đóng gói",
  SHIPPING: "Giao cho đơn vị vận chuyển",
  DELIVERED: "Đã giao hàng – trừ tồn kho thực & thu COD",
  COMPLETED: "Hoàn thành đơn hàng",
  CANCELLED: "Hủy đơn – hoàn tồn kho",
  RETURNED: "Hoàn hàng – nhập lại kho & hoàn tiền",
  REFUNDED: "Xác nhận đã hoàn tiền",
};

export function OrderDetail({ orderId, canManage }: { orderId: string; canManage: boolean }) {
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [shippingProvider, setShippingProvider] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [targetStatus, setTargetStatus] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không tải được đơn hàng");
        return;
      }
      setOrder(json.order);
      setInternalNote(json.order.internalNote || "");
      setTrackingCode(json.order.trackingCode || "");
      setShippingProvider(json.order.shippingProvider || "");
      setTargetStatus("");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  async function patchOrder(payload: Record<string, unknown>, label: string) {
    setBusy(label);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không cập nhật được đơn hàng");
        return false;
      }
      toast.success(json.message || "Đã cập nhật đơn hàng");
      await load();
      router.refresh();
      return true;
    } finally {
      setBusy(null);
    }
  }

  async function updateStatus(to: string) {
    if (to === "CANCELLED") {
      if (!confirm("Hủy đơn hàng này? Tồn kho và mã giảm giá sẽ được hoàn lại.")) return;
      await patchOrder({ status: "CANCELLED", cancelReason: cancelReason.trim() || "Cửa hàng hủy đơn", note: cancelReason.trim() || "Cửa hàng hủy đơn" }, "status");
      return;
    }
    if (to === "DELIVERED" && !confirm("Xác nhận đã giao hàng? Tồn kho thực sẽ bị trừ và đơn COD được ghi nhận đã thu tiền.")) return;
    if (to === "RETURNED" && !confirm("Xác nhận hoàn hàng? Tồn kho sẽ được nhập lại và thanh toán chuyển sang hoàn tiền.")) return;
    await patchOrder(
      {
        status: to,
        note: note.trim() || undefined,
        ...(to === "SHIPPING" ? { trackingCode: trackingCode.trim() || undefined, shippingProvider: shippingProvider.trim() || undefined } : {}),
      },
      "status"
    );
  }

  async function confirmPayment() {
    if (!confirm("Xác nhận đã nhận được thanh toán cho đơn hàng này?")) return;
    setBusy("confirm");
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/confirm-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim() || "Quản trị viên xác nhận thanh toán" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không xác nhận được thanh toán");
        return;
      }
      toast.success(json.message || "Đã xác nhận thanh toán");
      await load();
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function saveInternalNote() {
    await patchOrder({ internalNote }, "note");
  }

  async function saveTracking() {
    if (!trackingCode.trim() && !shippingProvider.trim()) {
      toast.error("Nhập mã vận đơn hoặc đơn vị vận chuyển");
      return;
    }
    await patchOrder({ trackingCode: trackingCode.trim(), shippingProvider: shippingProvider.trim() }, "tracking");
  }

  if (loading && !order) {
    return <div className="flex h-64 items-center justify-center text-ink-muted"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang tải đơn hàng...</div>;
  }
  if (!order) {
    return (
      <Card className="p-6 text-center text-sm text-ink-muted">
        Không tìm thấy đơn hàng. <Link href="/admin/don-hang" className="text-brand-700 underline">Quay lại danh sách</Link>
      </Card>
    );
  }

  const nextStatuses = ALLOWED[order.status] || [];
  const profit = order.items.reduce((s, i) => s + (Number(i.unitPrice) - Number(i.costPrice ?? 0)) * i.quantity, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm"><Link href="/admin/don-hang"><ArrowLeft className="h-4 w-4" /></Link></Button>
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink">Đơn hàng {order.code}</h1>
            <p className="text-xs text-ink-muted">Tạo lúc {formatDateTime(order.createdAt)} · {order.paymentMethod === "COD" ? "COD" : paymentMethodLabel(order.paymentMethod)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={`/admin/don-hang/${order.id}/print?type=package`} target="_blank"><Printer className="mr-1 h-4 w-4" /> In phiếu đóng gói</a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={`/admin/don-hang/${order.id}/print?type=shipping`} target="_blank"><Truck className="mr-1 h-4 w-4" /> In phiếu giao hàng</a>
          </Button>
          <Button variant="outline" size="icon-sm" onClick={load} title="Làm mới"><RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /></Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {/* Sản phẩm */}
          <Card className="p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Sản phẩm ({order.items.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-200 text-left text-[11px] uppercase tracking-wide text-ink-muted">
                    <th className="pb-2">Sản phẩm</th>
                    <th className="pb-2 text-right">Đơn giá</th>
                    <th className="pb-2 text-right">SL</th>
                    <th className="pb-2 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id} className="border-b border-cream-100 last:border-0">
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                            {item.image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.image} alt={item.productName} className="h-full w-full object-cover" loading="lazy" />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="line-clamp-1 text-sm font-medium text-ink">{item.productName}</p>
                            <p className="text-[11px] text-ink-muted">{item.variantName} · SKU {item.sku}</p>
                            {item.costPrice != null && (
                              <p className="text-[10px] text-ink-light">Giá nhập: {formatVND(item.costPrice)}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 text-right text-xs">
                        {formatVND(item.unitPrice)}
                        {Number(item.originalUnitPrice) > Number(item.unitPrice) && (
                          <span className="block text-[10px] text-ink-light line-through">{formatVND(item.originalUnitPrice)}</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right">{item.quantity}</td>
                      <td className="py-2.5 text-right font-medium">{formatVND(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-ink-muted"><span>Tạm tính</span><span>{formatVND(order.subtotal)}</span></div>
              {Number(order.tierDiscount) > 0 && <div className="flex justify-between text-sage-700"><span>Mua nhiều giảm giá</span><span>-{formatVND(order.tierDiscount)}</span></div>}
              {Number(order.couponDiscount) > 0 && <div className="flex justify-between text-blush-500"><span>Mã {order.couponCode}</span><span>-{formatVND(order.couponDiscount)}</span></div>}
              <div className="flex justify-between text-ink-muted"><span>Phí vận chuyển</span><span>{formatVND(order.shippingFee)}</span></div>
              <div className="flex justify-between border-t border-cream-200 pt-1.5 font-semibold"><span>Tổng cộng</span><span className="text-brand-700">{formatVND(order.total)}</span></div>
              {order.codAmount != null && <div className="flex justify-between text-xs text-ink-muted"><span>Thu hộ COD</span><span>{formatVND(order.codAmount)}</span></div>}
              <div className="flex justify-between text-xs text-ink-muted"><span>Lợi nhuận gộp ước tính</span><span>{formatVND(profit)}</span></div>
            </div>
          </Card>

          {/* Thanh toán */}
          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
                <Banknote className="h-4 w-4 text-brand-500" /> Thanh toán
              </h2>
              {order.payment && order.payment.status !== "PAID" && !["CANCELLED", "REFUNDED"].includes(order.status) && canManage && (
                <Button size="sm" onClick={confirmPayment} disabled={busy === "confirm"}>
                  {busy === "confirm" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="mr-1 h-3.5 w-3.5" />}
                  {order.paymentMethod === "COD" ? "Xác nhận đã thu COD" : "Xác nhận đã nhận thanh toán"}
                </Button>
              )}
            </div>
            {order.payment ? (
              <>
                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  <p className="text-ink-muted">Phương thức: <b className="text-ink">{paymentMethodLabel(order.payment.method)}</b></p>
                  <p className="text-ink-muted">Trạng thái: <b className={order.payment.status === "PAID" ? "text-sage-700" : "text-amber-700"}>{paymentStatusLabel(order.payment.status)}</b></p>
                  <p className="text-ink-muted">Số tiền: <b className="text-ink">{formatVND(order.payment.amount)}</b></p>
                  <p className="text-ink-muted">Đã thu: <b className="text-ink">{formatVND(order.payment.paidAmount)}</b></p>
                  {order.payment.transferContent && <p className="text-ink-muted">Nội dung CK: <b className="text-ink">{order.payment.transferContent}</b></p>}
                  {order.payment.isTest && <p className="text-amber-700">⚠ Giao dịch THỬ NGHIỆM – không tính doanh thu thật</p>}
                </div>
                {order.payment.proofImageUrl && (
                  <a href={order.payment.proofImageUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 underline">
                    <ExternalLink className="h-3.5 w-3.5" /> Xem minh chứng chuyển khoản của khách
                  </a>
                )}
                {order.payment.checkoutUrl && order.payment.status !== "PAID" && (
                  <p className="mt-2 break-all text-[11px] text-ink-light">Link thanh toán: {order.payment.checkoutUrl}</p>
                )}
                <div className="mt-4">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-light">Lịch sử giao dịch</p>
                  <div className="space-y-1.5">
                    {order.payment.transactions.map((t) => (
                      <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-cream-50 px-3 py-2 text-xs">
                        <span className="font-medium text-ink">{t.type} · {t.provider}</span>
                        <span className="text-ink-muted">{t.note}</span>
                        <span className="text-ink-light">{formatDateTime(t.createdAt)}</span>
                      </div>
                    ))}
                    {order.payment.transactions.length === 0 && <p className="text-xs text-ink-light">Chưa có giao dịch.</p>}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-muted">Không có bản ghi thanh toán.</p>
            )}
          </Card>

          {/* Lịch sử trạng thái */}
          <Card className="p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Lịch sử trạng thái</h2>
            <ol className="space-y-3">
              {order.statusLog.map((log) => (
                <li key={log.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-400" />
                  <div>
                    <p className="font-medium text-ink">{orderStatusLabel(log.toStatus)}</p>
                    <p className="text-xs text-ink-muted">
                      {formatDateTime(log.createdAt)}
                      {log.createdBy ? ` · ${log.createdBy.name}` : ""}
                      {log.note ? ` · ${log.note}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* Cột phải */}
        <div className="space-y-5">
          {canManage && (
            <Card className="p-5">
              <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-ink">
                <PackageCheck className="h-4 w-4 text-brand-500" /> Cập nhật trạng thái
              </h2>
              <p className="mb-2 text-xs text-ink-muted">
                Trạng thái hiện tại: <b className="text-ink">{orderStatusLabel(order.status)}</b>
              </p>
              {nextStatuses.length === 0 ? (
                <p className="rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">Đơn hàng đã ở trạng thái cuối, không thể chuyển tiếp.</p>
              ) : (
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <Label>Chuyển sang</Label>
                    <Select value={targetStatus} onValueChange={setTargetStatus}>
                      <SelectTrigger><SelectValue placeholder="Chọn trạng thái mới" /></SelectTrigger>
                      <SelectContent>
                        {nextStatuses.map((s) => (
                          <SelectItem key={s} value={s}>{orderStatusLabel(s)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {targetStatus && <p className="text-[11px] text-ink-light">{TRANSITION_HINT[targetStatus]}</p>}
                  </div>
                  {targetStatus === "SHIPPING" && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Đơn vị vận chuyển</Label>
                        <Input value={shippingProvider} onChange={(e) => setShippingProvider(e.target.value)} placeholder="GHN / GHTK / Viettel Post..." className="h-9 text-xs" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">Mã vận đơn</Label>
                        <Input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} placeholder="Mã vận đơn" className="h-9 text-xs" />
                      </div>
                    </div>
                  )}
                  {targetStatus === "CANCELLED" && (
                    <div className="space-y-1">
                      <Label className="text-[11px]">Lý do hủy</Label>
                      <Input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="VD: Khách yêu cầu hủy" className="h-9 text-xs" />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-[11px]">Ghi chú trạng thái (không bắt buộc)</Label>
                    <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú hiển thị trong lịch sử" className="h-9 text-xs" />
                  </div>
                  <Button className="w-full" disabled={!targetStatus || busy === "status"} onClick={() => updateStatus(targetStatus)}>
                    {busy === "status" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Xác nhận cập nhật
                  </Button>
                </div>
              )}
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Vận chuyển</h2>
            <div className="space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Đơn vị vận chuyển</Label>
                  <Input value={shippingProvider} onChange={(e) => setShippingProvider(e.target.value)} placeholder="manual / GHN..." className="h-9 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Mã vận đơn</Label>
                  <Input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} placeholder="Nhập mã vận đơn" className="h-9 text-xs" />
                </div>
              </div>
              {canManage && (
                <Button variant="outline" size="sm" onClick={saveTracking} disabled={busy === "tracking"}>
                  {busy === "tracking" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />} Lưu mã vận đơn
                </Button>
              )}
              {order.shipping && (
                <p className="text-[11px] text-ink-light">
                  Phí ship: {formatVND(order.shippingFee)} · Khối lượng: {order.shipping.provider === "manual" ? "tính theo SP" : ""} · Trạng thái: {order.shipping.status}
                  {order.shipping.shippedAt ? ` · Gửi lúc ${formatDateTime(order.shipping.shippedAt)}` : ""}
                  {order.shipping.deliveredAt ? ` · Giao lúc ${formatDateTime(order.shipping.deliveredAt)}` : ""}
                </p>
              )}
            </div>
          </Card>

          <Card className="p-5 text-sm">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Người nhận & khách hàng</h2>
            <div className="space-y-1 text-ink-muted">
              <p className="font-medium text-ink">{order.shippingName}</p>
              <p>{order.shippingPhone}{order.shippingEmail ? ` · ${order.shippingEmail}` : ""}</p>
              <p className="leading-relaxed">{order.shippingAddress}, {order.shippingWard}, {order.shippingDistrict}, {order.shippingProvince}</p>
              {order.note && <p className="text-xs text-ink-light">Ghi chú khách: {order.note}</p>}
            </div>
            {order.customer && (
              <div className="mt-3 rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">
                <p>Khách hàng: <Link href={`/admin/khach-hang?q=${encodeURIComponent(order.customer.phone)}`} className="font-medium text-brand-700 hover:underline">{order.customer.name}</Link></p>
                <p className="mt-0.5">{order.customer.orderCount} đơn · Tổng chi tiêu {formatVND(order.customer.totalSpent)}</p>
              </div>
            )}
            {order.cancelledAt && (
              <p className="mt-3 rounded-xl bg-red-50 p-2.5 text-xs text-red-700">Đã hủy lúc {formatDateTime(order.cancelledAt)} · {order.cancelReason}</p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Ghi chú nội bộ</h2>
            <Textarea value={internalNote} onChange={(e) => setInternalNote(e.target.value)} rows={3} placeholder="Ghi chú chỉ nhân viên thấy (VD: khách hẹn giao chiều...)" maxLength={1000} />
            {canManage ? (
              <Button variant="outline" size="sm" className="mt-2.5" onClick={saveInternalNote} disabled={busy === "note"}>
                {busy === "note" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />} Lưu ghi chú
              </Button>
            ) : (
              <p className="mt-2 text-xs text-ink-light">Bạn không có quyền sửa ghi chú.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

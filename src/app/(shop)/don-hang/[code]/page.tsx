import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, Package, Truck, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { OrderPaymentPanel } from "@/components/shop/order-payment";
import { formatDateTime, formatVND, orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import { isPaymentTestMode } from "@/lib/payments";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  return {
    title: `Đơn hàng ${code}`,
    description: "Thông tin đơn hàng NEA Stationery.",
    robots: { index: false, follow: false },
  };
}

const STATUS_ICON: Record<string, React.ElementType> = {
  PENDING_PAYMENT: Clock,
  PENDING_CONFIRMATION: Clock,
  CONFIRMED: CheckCircle2,
  PACKING: Package,
  SHIPPING: Truck,
  DELIVERED: CheckCircle2,
  COMPLETED: CheckCircle2,
  CANCELLED: XCircle,
  RETURNED: XCircle,
  REFUNDED: XCircle,
};

const CANCEL_STEP: Record<string, string[]> = {
  PENDING_PAYMENT: ["PENDING_PAYMENT", "CANCELLED"],
  BANK_TRANSFER: ["PENDING_PAYMENT", "CONFIRMED", "PACKING", "SHIPPING", "DELIVERED"],
};

export default async function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const order = await prisma.order.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      items: true,
      payment: true,
      shipping: true,
      statusLog: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!order) notFound();

  const payment = order.payment;
  const testMode = isPaymentTestMode();
  const trackingSteps = ["PENDING_CONFIRMATION", "CONFIRMED", "PACKING", "SHIPPING", "DELIVERED", "COMPLETED"];
  const isCancelled = ["CANCELLED", "RETURNED", "REFUNDED"].includes(order.status);
  const currentStepIndex = trackingSteps.indexOf(order.status);
  const canCancel =
    ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"].includes(order.status) &&
    order.paymentStatus !== "PAID"
      ? true
      : ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"].includes(order.status);
  void CANCEL_STEP;

  const bankInfo = (payment?.bankInfo as { bankCode?: string; bankName?: string; accountNumber?: string; accountName?: string } | null) ?? null;

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-ink-muted">Mã đơn hàng</p>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{order.code}</h1>
          <p className="mt-1 text-xs text-ink-muted">Đặt lúc {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
              isCancelled ? "bg-red-100 text-red-700" : order.status === "COMPLETED" || order.status === "DELIVERED" ? "bg-sage-100 text-sage-700" : "bg-brand-100 text-brand-800"
            )}
          >
            {orderStatusLabel(order.status)}
          </span>
          <span className="text-xs text-ink-muted">Thanh toán: {paymentStatusLabel(order.paymentStatus)}</span>
        </div>
      </div>

      {/* Tiến trình đơn hàng */}
      {!isCancelled && (
        <div className="mb-5 overflow-x-auto rounded-2xl border border-cream-300 bg-white p-4">
          <div className="flex min-w-[560px] items-center justify-between gap-1">
            {trackingSteps.map((step, i) => {
              const done = currentStepIndex >= i;
              const Icon = STATUS_ICON[step] ?? Clock;
              return (
                <div key={step} className="flex flex-1 flex-col items-center gap-1.5 text-center">
                  <span
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full border-2 transition",
                      done ? "border-brand-500 bg-brand-500 text-white" : "border-cream-300 bg-white text-ink-light"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className={cn("text-[11px] leading-tight", done ? "font-medium text-ink" : "text-ink-light")}>
                    {orderStatusLabel(step)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {/* Thanh toán */}
          {payment && (
            <section className="rounded-2xl border border-cream-300 bg-white p-5">
              <h2 className="mb-3 font-display text-lg font-semibold text-ink">
                Thanh toán · {paymentMethodLabel(payment.method)}
              </h2>
              <OrderPaymentPanel
                orderCode={order.code}
                phone={order.shippingPhone}
                orderStatus={order.status}
                canCancel={canCancel}
                testMode={testMode}
                payment={{
                  method: payment.method,
                  status: payment.status,
                  amount: Number(payment.amount),
                  qrData: payment.qrData,
                  transferContent: payment.transferContent,
                  bankInfo,
                  checkoutUrl: payment.checkoutUrl,
                  isTest: payment.isTest,
                  proofImageUrl: payment.proofImageUrl,
                }}
              />
            </section>
          )}

          {/* Sản phẩm */}
          <section className="rounded-2xl border border-cream-300 bg-white p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Sản phẩm ({order.items.length})</h2>
            <div className="space-y-3">
              {order.items.map((item) => (
                <div key={item.id} className="flex gap-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-cream-100">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.productName} className="h-full w-full object-cover" loading="lazy" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    {item.slug ? (
                      <Link href={`/san-pham/${item.slug}`} className="line-clamp-2 text-sm font-medium text-ink hover:text-brand-700">
                        {item.productName}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 text-sm font-medium text-ink">{item.productName}</p>
                    )}
                    <p className="text-xs text-ink-muted">{item.variantName} · SKU {item.sku}</p>
                    <p className="text-xs text-ink-light">
                      {formatVND(item.unitPrice)} × {item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-brand-700">{formatVND(item.lineTotal)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Lịch sử trạng thái */}
          <section className="rounded-2xl border border-cream-300 bg-white p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Lịch sử đơn hàng</h2>
            <ol className="space-y-3">
              {order.statusLog.map((log) => (
                <li key={log.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-400" />
                  <div>
                    <p className="font-medium text-ink">{orderStatusLabel(log.toStatus)}</p>
                    <p className="text-xs text-ink-muted">
                      {formatDateTime(log.createdAt)}
                      {log.note ? ` · ${log.note}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Cột phải */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-cream-300 bg-white p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Tóm tắt thanh toán</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-ink-muted"><span>Tạm tính</span><span className="text-ink">{formatVND(order.subtotal)}</span></div>
              {Number(order.tierDiscount) > 0 && (
                <div className="flex justify-between text-sage-700"><span>Mua nhiều giảm giá</span><span>-{formatVND(order.tierDiscount)}</span></div>
              )}
              {Number(order.couponDiscount) > 0 && (
                <div className="flex justify-between text-blush-500"><span>Mã {order.couponCode}</span><span>-{formatVND(order.couponDiscount)}</span></div>
              )}
              <div className="flex justify-between text-ink-muted">
                <span>Phí vận chuyển</span>
                <span className="text-ink">
                  {Number(order.shippingFee) === 0 ? "Miễn phí" : formatVND(order.shippingFee)}
                  {Number(order.shippingDiscount) > 0 && Number(order.shippingFee) === 0 && (
                    <span className="ml-1 text-xs text-ink-light line-through">{formatVND(Number(order.shippingDiscount))}</span>
                  )}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-cream-200 pt-2.5">
                <span className="font-medium text-ink">Tổng cộng</span>
                <span className="font-display text-2xl font-semibold text-brand-700">{formatVND(order.total)}</span>
              </div>
              {order.paymentMethod === "COD" && (
                <p className="rounded-xl bg-cream-100 p-2.5 text-xs text-ink-muted">
                  Số tiền thu hộ COD: <b className="text-ink">{formatVND(order.codAmount ?? order.total)}</b>
                  {order.paymentStatus === "PAID" ? " · Đã thu" : " · Chưa thu"}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-cream-300 bg-white p-5 text-sm">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Thông tin giao hàng</h2>
            <div className="space-y-1.5 text-ink-muted">
              <p className="font-medium text-ink">{order.shippingName}</p>
              <p>{order.shippingPhone}{order.shippingEmail ? ` · ${order.shippingEmail}` : ""}</p>
              <p>
                {order.shippingAddress}, {order.shippingWard}, {order.shippingDistrict}, {order.shippingProvince}
              </p>
              {order.trackingCode && (
                <p className="mt-2 rounded-lg bg-cream-50 p-2 text-xs">
                  Mã vận đơn: <b className="text-ink">{order.trackingCode}</b>
                  {order.shippingProvider ? ` (${order.shippingProvider})` : ""}
                </p>
              )}
              {order.note && <p className="text-xs text-ink-light">Ghi chú: {order.note}</p>}
            </div>
            <div className="mt-4 rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">
              <p className="font-medium text-ink">Cần hỗ trợ?</p>
              <p>Gọi hotline hoặc nhắn Zalo của cửa hàng và đọc mã đơn <b>{order.code}</b> để được hỗ trợ nhanh nhất.</p>
              <Link href="/lien-he" className="mt-1 inline-block font-medium text-brand-700 hover:underline">Xem thông tin liên hệ →</Link>
            </div>
          </section>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-ink-light">
        Hãy lưu lại mã đơn hàng <b className="text-ink">{order.code}</b> và số điện thoại đặt hàng để tra cứu đơn về sau.
      </p>
    </div>
  );
}

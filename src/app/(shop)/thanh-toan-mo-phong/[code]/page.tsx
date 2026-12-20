import type { Metadata } from "next";
import Link from "next/link";
import { FlaskConical, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/db";
import { isPaymentTestMode } from "@/lib/payments";
import { formatVND, orderStatusLabel } from "@/lib/format";
import { MockPayButtons } from "@/components/shop/mock-pay-buttons";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mô phỏng thanh toán (thử nghiệm)",
  robots: { index: false, follow: false },
};

export default async function MockPaymentPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const testMode = isPaymentTestMode();

  const order = await prisma.order.findUnique({
    where: { code: code.toUpperCase() },
    include: { payment: true },
  });

  if (!testMode) {
    return (
      <div className="container-page flex flex-col items-center justify-center py-20 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600">
          <ShieldAlert className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold text-ink">Chế độ thử nghiệm đang tắt</h1>
        <p className="mt-2 max-w-md text-sm text-ink-muted">
          Trang này chỉ hoạt động khi biến môi trường <code className="rounded bg-cream-200 px-1.5 py-0.5 text-xs">PAYMENT_TEST_MODE=true</code> ở môi trường phát triển (không phải production).
        </p>
        <Button asChild className="mt-5"><Link href="/">Về trang chủ</Link></Button>
      </div>
    );
  }

  if (!order || !order.payment) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Không tìm thấy đơn hàng</h1>
        <Button asChild className="mt-4"><Link href="/">Về trang chủ</Link></Button>
      </div>
    );
  }

  if (!order.payment.isTest) {
    return (
      <div className="container-page flex flex-col items-center justify-center py-20 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <ShieldAlert className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold text-ink">Đơn hàng này không phải giao dịch thử nghiệm</h1>
        <p className="mt-2 max-w-md text-sm text-ink-muted">
          Chỉ các giao dịch được tạo trong chế độ thử nghiệm (khi cổng thanh toán chưa cấu hình API key) mới có thể mô phỏng tại đây.
        </p>
        <Button asChild className="mt-5"><Link href={`/don-hang/${order.code}`}>Quay lại đơn hàng</Link></Button>
      </div>
    );
  }

  const alreadyPaid = order.payment.status === "PAID";

  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-xl rounded-3xl border border-amber-200 bg-white p-6 shadow-card sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-xl font-semibold text-ink">Cổng thanh toán THỬ NGHIỆM – {order.payment.method}</h1>
            <p className="text-xs text-amber-700">Giao dịch mô phỏng, KHÔNG phải giao dịch tiền thật</p>
          </div>
        </div>

        <div className="mt-5 space-y-2 rounded-xl bg-cream-50 p-4 text-sm">
          <div className="flex justify-between"><span className="text-ink-muted">Mã đơn hàng</span><span className="font-medium text-ink">{order.code}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Trạng thái đơn</span><span className="font-medium text-ink">{orderStatusLabel(order.status)}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Số tiền</span><span className="font-semibold text-brand-700">{formatVND(order.payment.amount)}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Trạng thái thanh toán</span><span className="font-medium text-ink">{order.payment.status}</span></div>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          Đây là chế độ mô phỏng dành cho môi trường phát triển khi chưa có API key của cổng thanh toán.
          Giao dịch được đánh dấu <b>isTest = true</b> và <b>không được tính vào doanh thu, lợi nhuận thật</b> trên dashboard.
          Trong môi trường production, hãy cấu hình API key thật và tắt <code>PAYMENT_TEST_MODE</code>.
        </div>

        {alreadyPaid ? (
          <div className="mt-5 space-y-3 text-center">
            <p className="text-sm font-medium text-sage-700">Giao dịch thử nghiệm này đã được xác nhận thanh toán.</p>
            <Button asChild><Link href={`/don-hang/${order.code}`}>Quay lại đơn hàng</Link></Button>
          </div>
        ) : (
          <div className="mt-6">
            <MockPayButtons orderCode={order.code} />
            <p className="mt-3 text-center text-xs text-ink-light">
              Sau khi mô phỏng, bạn sẽ được đưa về trang đơn hàng để xem trạng thái cập nhật.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

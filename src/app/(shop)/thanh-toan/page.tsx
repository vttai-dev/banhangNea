import type { Metadata } from "next";
import { Breadcrumb } from "@/components/shop/breadcrumb";
import { CheckoutForm, type PaymentOption } from "@/components/shop/checkout-form";
import { getPaymentSettings } from "@/lib/settings";
import { isPaymentTestMode } from "@/lib/payments";

export const metadata: Metadata = {
  title: "Thanh toán đơn hàng",
  description: "Hoàn tất thông tin giao hàng và chọn phương thức thanh toán cho đơn hàng NEA Stationery.",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const payment = await getPaymentSettings();
  const testMode = isPaymentTestMode();

  const payosConfigured = !!(process.env.PAYOS_CLIENT_ID && process.env.PAYOS_API_KEY && process.env.PAYOS_CHECKSUM_KEY);
  const vnpayConfigured = !!(process.env.VNPAY_TMN_CODE && process.env.VNPAY_HASH_SECRET);
  const momoConfigured = !!(process.env.MOMO_PARTNER_CODE && process.env.MOMO_ACCESS_KEY && process.env.MOMO_SECRET_KEY);
  const zalopayConfigured = !!(process.env.ZALOPAY_APP_ID && process.env.ZALOPAY_KEY1 && process.env.ZALOPAY_KEY2);

  const options: PaymentOption[] = [];

  if (payment.codEnabled) {
    options.push({
      method: "COD",
      label: "Thanh toán khi nhận hàng (COD)",
      description: "Bạn chỉ thanh toán cho nhân viên giao hàng khi nhận được sản phẩm.",
      note:
        payment.codMaxAmount > 0
          ? `Áp dụng cho đơn tối đa ${new Intl.NumberFormat("vi-VN").format(payment.codMaxAmount)}₫`
          : undefined,
    });
  }
  if (payment.bankTransferEnabled) {
    options.push({
      method: "BANK_TRANSFER",
      label: "Chuyển khoản ngân hàng (VietQR)",
      description: "Quét mã VietQR để chuyển khoản nhanh, nội dung ghi mã đơn hàng. Cửa hàng xác nhận sau khi đối chiếu.",
    });
  }
  if (payment.payosEnabled) {
    if (payosConfigured) {
      options.push({
        method: "PAYOS",
        label: "Thanh toán trực tuyến payOS",
        description: "Cổng thanh toán payOS: QR ngân hàng, thẻ ATM/Visa, ví điện tử. Xác nhận tự động sau khi thanh toán.",
      });
    } else if (testMode) {
      options.push({
        method: "PAYOS",
        label: "payOS – CHẾ ĐỘ THỬ NGHIỆM",
        description: "Chưa cấu hình API key payOS. Giao dịch sẽ được mô phỏng và KHÔNG tính vào doanh thu thật.",
        note: "Chỉ dùng để kiểm thử ở môi trường phát triển.",
      });
    }
  }
  if (payment.vnpayEnabled && (vnpayConfigured || testMode)) {
    options.push({
      method: "VNPAY",
      label: vnpayConfigured ? "Thanh toán VNPay" : "VNPay – CHẾ ĐỘ THỬ NGHIỆM",
      description: vnpayConfigured
        ? "Cổng thanh toán VNPay (ATM, Visa/Mastercard, QR)."
        : "Chưa cấu hình API key VNPay – giao dịch mô phỏng, không tính doanh thu thật.",
    });
  }
  if (payment.momoEnabled && (momoConfigured || testMode)) {
    options.push({
      method: "MOMO",
      label: momoConfigured ? "Ví MoMo" : "MoMo – CHẾ ĐỘ THỬ NGHIỆM",
      description: momoConfigured
        ? "Thanh toán nhanh bằng ứng dụng Ví MoMo."
        : "Chưa cấu hình API key MoMo – giao dịch mô phỏng, không tính doanh thu thật.",
    });
  }
  if (payment.zalopayEnabled && (zalopayConfigured || testMode)) {
    options.push({
      method: "ZALOPAY",
      label: zalopayConfigured ? "ZaloPay" : "ZaloPay – CHẾ ĐỘ THỬ NGHIỆM",
      description: zalopayConfigured
        ? "Thanh toán bằng ví ZaloPay hoặc thẻ liên kết."
        : "Chưa cấu hình API key ZaloPay – giao dịch mô phỏng, không tính doanh thu thật.",
    });
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <Breadcrumb items={[{ label: "Giỏ hàng", href: "/gio-hang" }, { label: "Thanh toán" }]} />
      <h1 className="section-title mb-5">Thanh toán</h1>
      <CheckoutForm paymentOptions={options} />
    </div>
  );
}

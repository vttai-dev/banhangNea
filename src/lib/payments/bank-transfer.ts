import type { PaymentProvider } from "./types";
import { getBankSettings } from "@/lib/settings";

/**
 * Chuyển khoản ngân hàng: trả về thông tin tài khoản & mã VietQR (ảnh công khai img.vietqr.io).
 * Nội dung chuyển khoản = mã đơn hàng. Admin xác nhận thanh toán thủ công sau khi đối chiếu.
 */
export const bankTransferProvider: PaymentProvider = {
  id: "BANK_TRANSFER",
  label: "Chuyển khoản ngân hàng (VietQR)",
  isConfigured: () => true,
  supportsWebhook: false,
  async createPayment(ctx) {
    const bank = await getBankSettings();
    const transferContent = ctx.orderCode;

    let qrData: string | undefined;
    if (bank.vietqrEnabled && bank.bankCode && bank.accountNumber) {
      const params = new URLSearchParams({
        amount: String(Math.round(ctx.amount)),
        addInfo: transferContent,
        accountName: bank.accountName,
      });
      qrData = `https://img.vietqr.io/image/${encodeURIComponent(
        bank.bankCode
      )}-${encodeURIComponent(bank.accountNumber)}-compact2.png?${params.toString()}`;
    }

    return {
      status: "UNPAID",
      qrData,
      transferContent,
      bankInfo: {
        bankCode: bank.bankCode,
        bankName: bank.bankName,
        accountNumber: bank.accountNumber,
        accountName: bank.accountName,
      },
      message: `Vui lòng chuyển khoản đúng số tiền và ghi nội dung: ${transferContent}`,
    };
  },
};

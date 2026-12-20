import type { PaymentProvider } from "./types";

/** Thanh toán khi nhận hàng: đơn được tạo ngay, ghi nhận chưa thanh toán, thu hộ khi giao. */
export const codProvider: PaymentProvider = {
  id: "COD",
  label: "Thanh toán khi nhận hàng (COD)",
  isConfigured: () => true,
  supportsWebhook: false,
  async createPayment() {
    return {
      status: "UNPAID",
      message: "Đơn hàng COD sẽ được thu tiền khi giao hàng.",
    };
  },
};

const VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export function formatVND(value: number | string | { toString(): string } | null | undefined): string {
  const n = Number(value ?? 0);
  if (!isFinite(n)) return "0₫";
  return VND.format(n).replace(/\s/g, " ");
}

export function formatNumber(value: number | string | null | undefined): string {
  return new Intl.NumberFormat("vi-VN").format(Number(value ?? 0));
}

/** Định dạng ngày giờ theo Asia/Ho_Chi_Minh (vi-VN) */
export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatShortDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  }).format(d);
}

export function percentOff(price: number, original?: number | null): number {
  if (!original || original <= price) return 0;
  return Math.round(((original - price) / original) * 100);
}

export function orderStatusLabel(status: string): string {
  const map: Record<string, string> = {
    PENDING_PAYMENT: "Chờ thanh toán",
    PENDING_CONFIRMATION: "Chờ xác nhận",
    CONFIRMED: "Đã xác nhận",
    PACKING: "Đang đóng gói",
    SHIPPING: "Đang giao hàng",
    DELIVERED: "Đã giao hàng",
    COMPLETED: "Hoàn thành",
    CANCELLED: "Đã hủy",
    RETURNED: "Hoàn hàng",
    REFUNDED: "Hoàn tiền",
  };
  return map[status] ?? status;
}

export function paymentStatusLabel(status: string): string {
  const map: Record<string, string> = {
    UNPAID: "Chưa thanh toán",
    PENDING: "Đang chờ thanh toán",
    PAID: "Đã thanh toán",
    FAILED: "Thanh toán thất bại",
    REFUNDED: "Đã hoàn tiền",
    EXPIRED: "Hết hạn thanh toán",
  };
  return map[status] ?? status;
}

export function paymentMethodLabel(method: string): string {
  const map: Record<string, string> = {
    COD: "Thanh toán khi nhận hàng (COD)",
    BANK_TRANSFER: "Chuyển khoản ngân hàng (VietQR)",
    PAYOS: "payOS",
    VNPAY: "VNPay",
    MOMO: "MoMo",
    ZALOPAY: "ZaloPay",
  };
  return map[method] ?? method;
}

export function productStatusLabel(status: string): string {
  const map: Record<string, string> = {
    DRAFT: "Bản nháp",
    SCHEDULED: "Hẹn giờ đăng",
    ACTIVE: "Đang kinh doanh",
    OUT_OF_STOCK: "Hết hàng",
    DISCONTINUED: "Ngừng kinh doanh",
  };
  return map[status] ?? status;
}

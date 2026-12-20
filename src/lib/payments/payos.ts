import crypto from "crypto";
import type { CreatePaymentResult, PaymentProvider, WebhookResult } from "./types";
import { isPaymentTestMode, siteUrl } from "./types";

/**
 * payOS – cổng thanh toán Việt Nam (https://payos.vn/docs).
 * Tài liệu API: https://payos.vn/docs/api/
 * Biến môi trường: PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY.
 *
 * - Khi đã cấu hình: tạo link thanh toán thật (hỗ trợ sandbox bằng bộ key test của payOS).
 * - Khi CHƯA cấu hình và PAYMENT_TEST_MODE=true (chỉ môi trường dev): trả về trang mô phỏng
 *   riêng, giao dịch được đánh dấu isTest=true và KHÔNG tính vào doanh thu thật.
 */
const PAYOS_API = "https://api-merchant.payos.vn/v2/payment-requests";

function env() {
  return {
    clientId: process.env.PAYOS_CLIENT_ID || "",
    apiKey: process.env.PAYOS_API_KEY || "",
    checksumKey: process.env.PAYOS_CHECKSUM_KEY || "",
  };
}

export function isPayosConfigured(): boolean {
  const { clientId, apiKey, checksumKey } = env();
  return !!(clientId && apiKey && checksumKey);
}

/**
 * Sắp xếp key theo alphabet, nối dạng key=value&... (bỏ qua giá trị null/undefined)
 */
export function buildDataString(data: Record<string, unknown>): string {
  return Object.keys(data)
    .filter((k) => data[k] !== undefined && data[k] !== null)
    .sort()
    .map((k) => `${k}=${typeof data[k] === "object" ? JSON.stringify(data[k]) : String(data[k])}`)
    .join("&");
}

/** Chữ ký tạo payment request: HMAC-SHA256(checksumKey, "amount=..&cancelUrl=..&description=..&orderCode=..&returnUrl=..") */
export function signCreateRequest(
  payload: { amount: number; cancelUrl: string; description: string; orderCode: number; returnUrl: string },
  checksumKey: string
): string {
  const data = `amount=${payload.amount}&cancelUrl=${payload.cancelUrl}&description=${payload.description}&orderCode=${payload.orderCode}&returnUrl=${payload.returnUrl}`;
  return crypto.createHmac("sha256", checksumKey).update(data).digest("hex");
}

/** Xác thực chữ ký webhook payOS từ object data */
export function verifyWebhookSignature(
  data: Record<string, unknown>,
  signature: string,
  checksumKey: string
): boolean {
  if (!signature || !checksumKey) return false;
  const expected = crypto
    .createHmac("sha256", checksumKey)
    .update(buildDataString(data))
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const payosProvider: PaymentProvider = {
  id: "PAYOS",
  label: "Thanh toán trực tuyến payOS (QR / ngân hàng / ví)",
  isConfigured: isPayosConfigured,
  supportsWebhook: true,

  async createPayment(ctx): Promise<CreatePaymentResult> {
    const { clientId, apiKey, checksumKey } = env();

    if (!clientId || !apiKey || !checksumKey) {
      if (isPaymentTestMode()) {
        return {
          status: "PENDING",
          checkoutUrl: `${siteUrl()}/thanh-toan-mo-phong/${ctx.orderCode}`,
          providerOrderId: String(ctx.numericOrderCode),
          isTest: true,
          message:
            "Chế độ thử nghiệm payOS (chưa cấu hình API key). Giao dịch này không tính vào doanh thu thật.",
        };
      }
      throw new Error(
        "Cổng payOS chưa được cấu hình. Vui lòng điền PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY hoặc bật chế độ thử nghiệm ở môi trường phát triển."
      );
    }

    const bodyPayload = {
      orderCode: ctx.numericOrderCode,
      amount: Math.round(ctx.amount),
      description: ctx.description.slice(0, 25),
      returnUrl: ctx.returnUrl,
      cancelUrl: ctx.cancelUrl,
    };
    const signature = signCreateRequest(bodyPayload, checksumKey);

    const res = await fetch(PAYOS_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": clientId,
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        ...bodyPayload,
        signature,
        items: ctx.items.map((i) => ({
          name: i.name.slice(0, 50),
          quantity: i.quantity,
          price: Math.round(i.price),
        })),
        buyerName: ctx.buyerName.slice(0, 50),
        buyerPhone: ctx.buyerPhone,
        buyerEmail: ctx.buyerEmail || undefined,
      }),
      cache: "no-store",
    });

    const json = (await res.json().catch(() => null)) as
      | {
          code?: string;
          desc?: string;
          data?: {
            checkoutUrl?: string;
            qrCode?: string;
            paymentLinkId?: string;
            orderCode?: number;
          };
        }
      | null;

    if (!res.ok || !json || json.code !== "00" || !json.data) {
      throw new Error(
        `payOS từ chối tạo thanh toán: ${json?.desc || `HTTP ${res.status}`}`
      );
    }

    return {
      status: "PENDING",
      checkoutUrl: json.data.checkoutUrl,
      qrData: json.data.qrCode,
      providerRef: json.data.paymentLinkId,
      providerOrderId: String(json.data.orderCode ?? ctx.numericOrderCode),
      isTest: false,
      message: "Đã tạo link thanh toán payOS",
    };
  },

  async verifyWebhook({ rawBody }): Promise<WebhookResult> {
    const { checksumKey } = env();
    const invalid: WebhookResult = {
      verified: false,
      success: false,
      providerOrderId: "",
      providerTxnId: "",
      amount: 0,
      message: "Chữ ký webhook không hợp lệ",
    };

    if (!checksumKey) return { ...invalid, message: "Chưa cấu hình PAYOS_CHECKSUM_KEY" };

    let payload: {
      code?: string;
      success?: boolean;
      data?: Record<string, unknown>;
      signature?: string;
    };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return { ...invalid, message: "Payload không phải JSON" };
    }

    const data = payload.data;
    const signature = payload.signature;
    if (!data || !signature) return invalid;

    if (!verifyWebhookSignature(data, signature, checksumKey)) return invalid;

    // data.code === "00" nghĩa là giao dịch thành công
    const success = data.code === "00" && payload.success !== false;
    const providerOrderId = String(data.orderCode ?? "");
    const providerTxnId = String(
      data.reference || data.paymentLinkId || `${providerOrderId}-${data.transactionDateTime || ""}`
    );

    return {
      verified: true,
      success,
      providerOrderId,
      providerTxnId,
      amount: Number(data.amount ?? 0),
      message: success ? "Thanh toán thành công" : String(data.desc || "Thanh toán thất bại"),
      raw: payload,
    };
  },
};

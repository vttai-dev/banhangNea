import crypto from "crypto";
import type { PaymentProvider, WebhookResult } from "./types";
import { isPaymentTestMode, siteUrl } from "./types";

/**
 * Khung adapter cho VNPay / MoMo / ZaloPay.
 * Mỗi cổng đọc cấu hình từ biến môi trường; khi chưa cấu hình sẽ báo lỗi rõ ràng
 * (trừ chế độ thử nghiệm ở môi trường phát triển với PAYMENT_TEST_MODE=true).
 */

function testFallback(orderCode: string) {
  return {
    status: "PENDING" as const,
    checkoutUrl: `${siteUrl()}/thanh-toan-mo-phong/${orderCode}`,
    isTest: true,
    message: "Chế độ thử nghiệm (chưa cấu hình API key). Giao dịch không tính vào doanh thu thật.",
  };
}

/* ───────────── VNPay ───────────── */

function vnpayConfig() {
  return {
    tmnCode: process.env.VNPAY_TMN_CODE || "",
    hashSecret: process.env.VNPAY_HASH_SECRET || "",
    url: process.env.VNPAY_URL || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
  };
}

export function signVnpayParams(params: Record<string, string>, secret: string): string {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k]).replace(/%20/g, "+")}`)
    .join("&");
  return crypto.createHmac("sha512", secret).update(sorted).digest("hex");
}

export const vnpayProvider: PaymentProvider = {
  id: "VNPAY",
  label: "VNPay",
  isConfigured: () => !!(vnpayConfig().tmnCode && vnpayConfig().hashSecret),
  supportsWebhook: true,
  async createPayment(ctx) {
    const { tmnCode, hashSecret, url } = vnpayConfig();
    if (!tmnCode || !hashSecret) {
      if (isPaymentTestMode()) return testFallback(ctx.orderCode);
      throw new Error("VNPay chưa được cấu hình (VNPAY_TMN_CODE, VNPAY_HASH_SECRET).");
    }
    const date = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const createdDate = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(
      date.getHours()
    )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;

    const params: Record<string, string> = {
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_TmnCode: tmnCode,
      vnp_Locale: "vn",
      vnp_CurrCode: "VND",
      vnp_TxnRef: ctx.orderCode,
      vnp_OrderInfo: `Thanh toan don hang ${ctx.orderCode}`,
      vnp_OrderType: "other",
      vnp_Amount: String(Math.round(ctx.amount) * 100),
      vnp_ReturnUrl: ctx.returnUrl,
      vnp_IpAddr: "127.0.0.1",
      vnp_CreateDate: createdDate,
      vnp_ExpireDate: createdDate,
    };
    const secureHash = signVnpayParams(params, hashSecret);
    const qs = new URLSearchParams({ ...params, vnp_SecureHash: secureHash });
    return {
      status: "PENDING",
      checkoutUrl: `${url}?${qs.toString()}`,
      providerOrderId: ctx.orderCode,
      message: "Đã tạo link thanh toán VNPay",
    };
  },
  async verifyWebhook({ query }): Promise<WebhookResult> {
    const { hashSecret } = vnpayConfig();
    const invalid: WebhookResult = {
      verified: false,
      success: false,
      providerOrderId: "",
      providerTxnId: "",
      amount: 0,
      message: "Chữ ký VNPay không hợp lệ",
    };
    if (!hashSecret) return { ...invalid, message: "Chưa cấu hình VNPAY_HASH_SECRET" };

    const secureHash = query.get("vnp_SecureHash") || "";
    const params: Record<string, string> = {};
    query.forEach((v, k) => {
      if (k !== "vnp_SecureHash" && k !== "vnp_SecureHashType") params[k] = v;
    });
    const expected = signVnpayParams(params, hashSecret);
    if (expected !== secureHash) return invalid;

    const success = query.get("vnp_ResponseCode") === "00" && query.get("vnp_TransactionStatus") === "00";
    return {
      verified: true,
      success,
      providerOrderId: query.get("vnp_TxnRef") || "",
      providerTxnId: query.get("vnp_TransactionNo") || "",
      amount: Number(query.get("vnp_Amount") || 0) / 100,
      message: success ? "Thanh toán VNPay thành công" : `VNPay lỗi: ${query.get("vnp_ResponseCode")}`,
    };
  },
};

/* ───────────── MoMo ───────────── */

function momoConfig() {
  return {
    partnerCode: process.env.MOMO_PARTNER_CODE || "",
    accessKey: process.env.MOMO_ACCESS_KEY || "",
    secretKey: process.env.MOMO_SECRET_KEY || "",
    endpoint: process.env.MOMO_ENDPOINT || "https://test-payment.momo.vn/v2/gateway/api/create",
  };
}

export const momoProvider: PaymentProvider = {
  id: "MOMO",
  label: "Ví MoMo",
  isConfigured: () => {
    const c = momoConfig();
    return !!(c.partnerCode && c.accessKey && c.secretKey);
  },
  supportsWebhook: true,
  async createPayment(ctx) {
    const { partnerCode, accessKey, secretKey, endpoint } = momoConfig();
    if (!partnerCode || !accessKey || !secretKey) {
      if (isPaymentTestMode()) return testFallback(ctx.orderCode);
      throw new Error("MoMo chưa được cấu hình (MOMO_PARTNER_CODE, MOMO_ACCESS_KEY, MOMO_SECRET_KEY).");
    }
    const requestId = `${partnerCode}-${Date.now()}`;
    const orderId = `${partnerCode}-${ctx.orderCode}-${Date.now()}`;
    const amount = Math.round(ctx.amount);
    const extraData = "";
    const requestType = "captureWallet";
    const rawSignature = `accessKey=${accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${ctx.returnUrl}&orderId=${orderId}&orderInfo=${ctx.description}&partnerCode=${partnerCode}&redirectUrl=${ctx.returnUrl}&requestId=${requestId}&requestType=${requestType}`;
    const signature = crypto.createHmac("sha256", secretKey).update(rawSignature).digest("hex");

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partnerCode,
        accessKey,
        requestId,
        amount,
        orderId,
        orderInfo: ctx.description,
        redirectUrl: ctx.returnUrl,
        ipnUrl: ctx.returnUrl,
        extraData,
        requestType,
        signature,
        lang: "vi",
      }),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as
      | { resultCode?: number; payUrl?: string; message?: string; orderId?: string }
      | null;
    if (!res.ok || !json || json.resultCode !== 0 || !json.payUrl) {
      throw new Error(`MoMo từ chối tạo thanh toán: ${json?.message || `HTTP ${res.status}`}`);
    }
    return {
      status: "PENDING",
      checkoutUrl: json.payUrl,
      providerOrderId: ctx.orderCode,
      providerRef: json.orderId,
      message: "Đã tạo link thanh toán MoMo",
    };
  },
  async verifyWebhook({ rawBody }): Promise<WebhookResult> {
    const { accessKey, secretKey } = momoConfig();
    const invalid: WebhookResult = {
      verified: false,
      success: false,
      providerOrderId: "",
      providerTxnId: "",
      amount: 0,
      message: "Chữ ký MoMo không hợp lệ",
    };
    if (!accessKey || !secretKey) return { ...invalid, message: "Chưa cấu hình MoMo" };
    let body: Record<string, string>;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return invalid;
    }
    const raw = `accessKey=${accessKey}&amount=${body.amount}&extraData=${body.extraData ?? ""}&message=${body.message}&orderId=${body.orderId}&orderInfo=${body.orderInfo}&orderType=${body.orderType}&partnerCode=${body.partnerCode}&payType=${body.payType}&requestId=${body.requestId}&responseTime=${body.responseTime}&resultCode=${body.resultCode}&transId=${body.transId}`;
    const expected = crypto.createHmac("sha256", secretKey).update(raw).digest("hex");
    if (expected !== body.signature) return invalid;

    // orderId dạng PARTNER-{orderCode}-{timestamp}
    const parts = (body.orderId || "").split("-");
    const orderCode = parts.length >= 2 ? parts[1] : body.orderId;
    return {
      verified: true,
      success: Number(body.resultCode) === 0,
      providerOrderId: orderCode || "",
      providerTxnId: String(body.transId || ""),
      amount: Number(body.amount || 0),
      message: body.message,
      raw: body,
    };
  },
};

/* ───────────── ZaloPay ───────────── */

function zalopayConfig() {
  return {
    appId: process.env.ZALOPAY_APP_ID || "",
    key1: process.env.ZALOPAY_KEY1 || "",
    key2: process.env.ZALOPAY_KEY2 || "",
    endpoint: process.env.ZALOPAY_ENDPOINT || "https://sb-openapi.zalopay.vn/v2/create",
  };
}

export const zalopayProvider: PaymentProvider = {
  id: "ZALOPAY",
  label: "ZaloPay",
  isConfigured: () => {
    const c = zalopayConfig();
    return !!(c.appId && c.key1 && c.key2);
  },
  supportsWebhook: true,
  async createPayment(ctx) {
    const { appId, key1, endpoint } = zalopayConfig();
    if (!appId || !key1) {
      if (isPaymentTestMode()) return testFallback(ctx.orderCode);
      throw new Error("ZaloPay chưa được cấu hình (ZALOPAY_APP_ID, ZALOPAY_KEY1, ZALOPAY_KEY2).");
    }
    const appTransId = `${new Date().toISOString().slice(2, 10).replace(/-/g, "")}_${ctx.orderCode}`;
    const amount = Math.round(ctx.amount);
    const appUser = ctx.buyerPhone || "nea";
    const embedData = JSON.stringify({ redirecturl: ctx.returnUrl });
    const items = JSON.stringify([{ itemid: ctx.orderCode, itemname: ctx.description, itemprice: amount, itemquantity: 1 }]);
    const raw = `${appId}|${appTransId}|${appUser}|${amount}|${Date.now()}|${embedData}|${items}`;
    const mac = crypto.createHmac("sha256", key1).update(raw).digest("hex");

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        app_id: appId,
        app_user: appUser,
        app_time: String(Date.now()),
        app_trans_id: appTransId,
        amount: String(amount),
        description: ctx.description,
        embed_data: embedData,
        item: items,
        mac,
        callback_url: ctx.returnUrl,
      }),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as
      | { return_code?: number; order_url?: string; return_message?: string; zp_trans_token?: string }
      | null;
    if (!res.ok || !json || json.return_code !== 1 || !json.order_url) {
      throw new Error(`ZaloPay từ chối tạo thanh toán: ${json?.return_message || `HTTP ${res.status}`}`);
    }
    return {
      status: "PENDING",
      checkoutUrl: json.order_url,
      providerOrderId: ctx.orderCode,
      providerRef: json.zp_trans_token,
      message: "Đã tạo link thanh toán ZaloPay",
    };
  },
  async verifyWebhook({ rawBody }): Promise<WebhookResult> {
    const { key2 } = zalopayConfig();
    const invalid: WebhookResult = {
      verified: false,
      success: false,
      providerOrderId: "",
      providerTxnId: "",
      amount: 0,
      message: "Chữ ký ZaloPay không hợp lệ",
    };
    if (!key2) return { ...invalid, message: "Chưa cấu hình ZALOPAY_KEY2" };
    let body: { data?: string; mac?: string; type?: number };
    try {
      body = JSON.parse(rawBody);
    } catch {
      return invalid;
    }
    if (!body.data || !body.mac) return invalid;
    const expected = crypto.createHmac("sha256", key2).update(body.data).digest("hex");
    if (expected !== body.mac) return invalid;

    let data: Record<string, string | number>;
    try {
      data = JSON.parse(body.data);
    } catch {
      return invalid;
    }
    const appTransId = String(data.app_trans_id || "");
    const orderCode = appTransId.includes("_") ? appTransId.split("_").slice(1).join("_") : appTransId;
    return {
      verified: true,
      success: body.type === 1,
      providerOrderId: orderCode,
      providerTxnId: String(data.zp_trans_id || ""),
      amount: Number(data.amount || 0),
      message: body.type === 1 ? "Thanh toán ZaloPay thành công" : "Giao dịch ZaloPay thất bại",
      raw: body,
    };
  },
};

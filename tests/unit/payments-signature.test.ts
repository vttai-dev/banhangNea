import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { buildDataString, signCreateRequest, verifyWebhookSignature } from "@/lib/payments/payos";
import { signVnpayParams } from "@/lib/payments/others";
import { applyPaymentResult } from "@/lib/payments/process";

describe("payOS – tạo chữ ký yêu cầu thanh toán", () => {
  const key = "test-checksum-key";

  it("signCreateRequest tạo HMAC-SHA256 đúng chuẩn payOS", () => {
    const payload = {
      amount: 150000,
      cancelUrl: "http://localhost:3000/don-hang/NEA1",
      description: "NEA NEA1",
      orderCode: 123456,
      returnUrl: "http://localhost:3000/don-hang/NEA1",
    };
    const expected = crypto
      .createHmac("sha256", key)
      .update(
        `amount=150000&cancelUrl=http://localhost:3000/don-hang/NEA1&description=NEA NEA1&orderCode=123456&returnUrl=http://localhost:3000/don-hang/NEA1`
      )
      .digest("hex");
    expect(signCreateRequest(payload, key)).toBe(expected);
    expect(signCreateRequest(payload, key)).toHaveLength(64);
  });

  it("chữ ký thay đổi khi số tiền thay đổi", () => {
    const base = {
      amount: 150000,
      cancelUrl: "http://x/cancel",
      description: "NEA",
      orderCode: 1,
      returnUrl: "http://x/return",
    };
    const s1 = signCreateRequest(base, key);
    const s2 = signCreateRequest({ ...base, amount: 150001 }, key);
    expect(s1).not.toBe(s2);
  });
});

describe("payOS – xác thực chữ ký webhook", () => {
  const key = "test-checksum-key";
  const data: Record<string, unknown> = {
    orderCode: 123456,
    amount: 150000,
    description: "NEA NEA1",
    accountNumber: "0123456789",
    reference: "FT2026",
    transactionDateTime: "2026-12-20 10:00:00",
    currency: "VND",
    paymentLinkId: "plink-1",
    code: "00",
    desc: "Thành công",
    counterAccountBankId: "",
    counterAccountName: "",
  };

  function sign(d: Record<string, unknown>, k = key) {
    return crypto.createHmac("sha256", k).update(buildDataString(d)).digest("hex");
  }

  it("buildDataString sắp xếp key theo alphabet, bỏ qua null/undefined", () => {
    expect(buildDataString({ b: 2, a: 1, c: undefined, d: null })).toBe("a=1&b=2");
  });

  it("chữ ký hợp lệ được chấp nhận", () => {
    expect(verifyWebhookSignature(data, sign(data), key)).toBe(true);
  });

  it("từ chối khi payload bị sửa (sai số tiền)", () => {
    const sig = sign(data);
    expect(verifyWebhookSignature({ ...data, amount: 1 }, sig, key)).toBe(false);
  });

  it("từ chối chữ ký sai hoặc thiếu", () => {
    expect(verifyWebhookSignature(data, "deadbeef", key)).toBe(false);
    expect(verifyWebhookSignature(data, "", key)).toBe(false);
    expect(verifyWebhookSignature(data, sign(data, "key-khac"), key)).toBe(false);
  });

  it("từ chối khi checksum key rỗng (chưa cấu hình)", () => {
    expect(verifyWebhookSignature(data, sign(data), "")).toBe(false);
  });
});

describe("VNPay – ký tham số", () => {
  it("ký HMAC-SHA512 trên tham số đã sắp xếp", () => {
    const params = { vnp_TmnCode: "TEST", vnp_Amount: "15000000", vnp_TxnRef: "NEA1" };
    const sig = signVnpayParams(params, "secret");
    const expected = crypto
      .createHmac("sha512", "secret")
      .update("vnp_Amount=15000000&vnp_TmnCode=TEST&vnp_TxnRef=NEA1")
      .digest("hex");
    expect(sig).toBe(expected);
    expect(sig).toHaveLength(128);
  });
});

describe("applyPaymentResult – kiểm tra đầu vào cơ bản (không cần DB)", () => {
  it("từ chối khi thiếu mã giao dịch", async () => {
    const res = await applyPaymentResult({
      provider: "PAYOS",
      providerOrderId: "",
      providerTxnId: "",
      amount: 1000,
      success: true,
    });
    expect(res.ok).toBe(false);
    expect(res.processed).toBe(false);
  });
});

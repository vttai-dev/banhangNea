import crypto from "crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { buildDataString } from "@/lib/payments/payos";
import { verifyAndApplyWebhook } from "@/lib/payments/process";
import { cleanupTestData, testPhone, uniqueSuffix } from "../helpers/db";

const CHECKSUM_KEY = "test-payos-checksum-key";
const createdOrderIds: string[] = [];
const createdPhones: string[] = [];

beforeAll(() => {
  process.env.PAYOS_CHECKSUM_KEY = CHECKSUM_KEY;
});

afterAll(async () => {
  await cleanupTestData({ orderIds: createdOrderIds, phones: createdPhones });
  await prisma.$disconnect();
});

async function makePayosOrder(total: number, providerOrderId: string) {
  const phone = testPhone();
  createdPhones.push(phone);
  const order = await prisma.order.create({
    data: {
      code: `TST${uniqueSuffix().toUpperCase()}`,
      status: "PENDING_PAYMENT",
      paymentMethod: "PAYOS",
      paymentStatus: "UNPAID",
      subtotal: total,
      shippingFee: 0,
      total,
      shippingName: "Khách PayOS Test",
      shippingPhone: phone,
      shippingProvince: "TP. Hồ Chí Minh",
      shippingDistrict: "Quận 1",
      shippingWard: "Phường Bến Nghé",
      shippingAddress: "123 Test",
      payment: {
        create: {
          method: "PAYOS",
          status: "PENDING",
          amount: total,
          providerOrderId,
        },
      },
    },
    include: { payment: true },
  });
  createdOrderIds.push(order.id);
  return { order, payment: order.payment! };
}

function webhookData(params: { orderCode: number; amount: number; reference: string; code?: string }) {
  const code = params.code ?? "00";
  return {
    orderCode: params.orderCode,
    amount: params.amount,
    description: "NEA TEST",
    accountNumber: "0123456789",
    reference: params.reference,
    transactionDateTime: "2026-12-20 10:00:00",
    currency: "VND",
    paymentLinkId: `plink-${params.orderCode}`,
    code,
    desc: code === "00" ? "success" : "failed",
    counterAccountBankId: "",
    counterAccountBankName: "",
    counterAccountName: "",
    counterAccountNumber: "",
    virtualAccountName: "",
    virtualAccountNumber: "",
  };
}

function signedPayload(data: Record<string, unknown>, opts: { success?: boolean; badSignature?: boolean } = {}) {
  const validSignature = crypto.createHmac("sha256", CHECKSUM_KEY).update(buildDataString(data)).digest("hex");
  const success = opts.success ?? true;
  return JSON.stringify({
    code: success ? "00" : "01",
    desc: success ? "success" : "failed",
    success,
    data,
    signature: opts.badSignature ? "deadbeef" : validSignature,
  });
}

function observe(rawBody: string) {
  return verifyAndApplyWebhook("PAYOS", {
    rawBody,
    headers: new Headers(),
    query: new URLSearchParams(),
  });
}

describe("Webhook payOS – xác thực chữ ký, đối chiếu số tiền, idempotent", () => {
  it("chữ ký hợp lệ + đúng số tiền → ghi nhận PAID, đơn chuyển PENDING_CONFIRMATION", async () => {
    const { order, payment } = await makePayosOrder(150000, "777001");
    const reference = `FT-OK-${uniqueSuffix()}`;
    const body = signedPayload(webhookData({ orderCode: 777001, amount: 150000, reference }));

    const res = await observe(body);
    expect(res.ok).toBe(true);
    expect(res.processed).toBe(true);
    expect(res.duplicated).toBeFalsy();
    expect(res.orderCode).toBe(order.code);

    const paid = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(paid?.status).toBe("PAID");
    expect(Number(paid?.paidAmount)).toBe(150000);
    expect(paid?.confirmedAt).not.toBeNull();

    const updatedOrder = await prisma.order.findUnique({ where: { id: order.id } });
    expect(updatedOrder?.paymentStatus).toBe("PAID");
    expect(updatedOrder?.status).toBe("PENDING_CONFIRMATION");
    expect(updatedOrder?.paidAt).not.toBeNull();

    const logs = await prisma.orderStatusHistory.findMany({ where: { orderId: order.id } });
    expect(logs.some((l) => l.toStatus === "PENDING_CONFIRMATION")).toBe(true);

    // Webhook trùng lặp (gửi lại y hệt) → bỏ qua, không ghi giao dịch lần 2
    const duplicate = await observe(body);
    expect(duplicate.ok).toBe(true);
    expect(duplicate.processed).toBe(false);
    expect(duplicate.duplicated).toBe(true);

    const txns = await prisma.paymentTransaction.findMany({ where: { paymentId: payment.id } });
    expect(txns).toHaveLength(1);
    expect(txns[0].providerTxnId).toBe(reference);
    expect(txns[0].type).toBe("WEBHOOK");

    // Số dư đã thu không bị cộng dồn
    const paidAgain = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(Number(paidAgain?.paidAmount)).toBe(150000);
  });

  it("từ chối webhook có chữ ký sai → không đánh dấu thanh toán", async () => {
    const { order, payment } = await makePayosOrder(150000, "777002");
    const body = signedPayload(webhookData({ orderCode: 777002, amount: 150000, reference: `FT-BADSIG-${uniqueSuffix()}` }), {
      badSignature: true,
    });

    const res = await observe(body);
    expect(res.ok).toBe(false);
    expect(res.processed).toBe(false);
    expect(res.message).toContain("Chữ ký");

    const p = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(p?.status).toBe("PENDING");
    const o = await prisma.order.findUnique({ where: { id: order.id } });
    expect(o?.paymentStatus).toBe("UNPAID");
    expect(o?.status).toBe("PENDING_PAYMENT");
  });

  it("từ chối khi số tiền thanh toán không khớp đơn hàng (dù chữ ký hợp lệ)", async () => {
    const { order, payment } = await makePayosOrder(200000, "777003");
    const body = signedPayload(webhookData({ orderCode: 777003, amount: 150000, reference: `FT-WRONG-${uniqueSuffix()}` }));

    const res = await observe(body);
    expect(res.ok).toBe(false);
    expect(res.message).toContain("Số tiền");

    const p = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(p?.status).toBe("PENDING");
    const o = await prisma.order.findUnique({ where: { id: order.id } });
    expect(o?.paymentStatus).toBe("UNPAID");
  });

  it("giao dịch thất bại (chữ ký hợp lệ): payment FAILED, đơn vẫn chờ thanh toán; sau đó thành công thì cập nhật PAID", async () => {
    const { order, payment } = await makePayosOrder(100000, "777004");

    const failBody = signedPayload(
      webhookData({ orderCode: 777004, amount: 100000, reference: `FT-FAIL-${uniqueSuffix()}`, code: "01" }),
      { success: false }
    );
    const failRes = await observe(failBody);
    expect(failRes.ok).toBe(true);
    expect(failRes.processed).toBe(true);

    let p = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(p?.status).toBe("FAILED");
    let o = await prisma.order.findUnique({ where: { id: order.id } });
    expect(o?.paymentStatus).toBe("UNPAID");
    expect(o?.status).toBe("PENDING_PAYMENT");

    // Khách thử lại và thành công
    const okBody = signedPayload(webhookData({ orderCode: 777004, amount: 100000, reference: `FT-RETRY-${uniqueSuffix()}` }));
    const okRes = await observe(okBody);
    expect(okRes.ok).toBe(true);
    expect(okRes.processed).toBe(true);

    p = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(p?.status).toBe("PAID");
    o = await prisma.order.findUnique({ where: { id: order.id } });
    expect(o?.paymentStatus).toBe("PAID");
    expect(o?.status).toBe("PENDING_CONFIRMATION");
  });

  it("không ghi nhận thanh toán cho đơn đã hủy", async () => {
    const { order, payment } = await makePayosOrder(120000, "777005");
    await prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED", paymentStatus: "EXPIRED" } });

    const body = signedPayload(webhookData({ orderCode: 777005, amount: 120000, reference: `FT-CANCELLED-${uniqueSuffix()}` }));
    const res = await observe(body);
    expect(res.ok).toBe(false);
    expect(res.message).toContain("đã bị hủy");

    const p = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(p?.status).toBe("PENDING");
  });

  it("từ chối payload không phải JSON hoặc thiếu dữ liệu", async () => {
    const res = await observe("not-json");
    expect(res.ok).toBe(false);
    const res2 = await observe(JSON.stringify({ code: "00", success: true }));
    expect(res2.ok).toBe(false);
  });
});

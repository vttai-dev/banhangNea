import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { applyPaymentResult } from "@/lib/payments/process";
import { isPaymentTestMode } from "@/lib/payments";

const schema = z.object({
  orderCode: z.string().trim().min(4).max(40),
  outcome: z.enum(["success", "failure"]),
});

/**
 * POST /api/payments/mock/complete – CHỈ hoạt động khi PAYMENT_TEST_MODE=true và NODE_ENV != production.
 * Mô phỏng kết quả webhook payOS cho giao dịch thử nghiệm (payment.isTest = true),
 * các giao dịch này KHÔNG được tính vào doanh thu thật trên dashboard.
 */
export async function POST(req: Request) {
  if (!isPaymentTestMode()) {
    return fail("Chế độ thanh toán thử nghiệm đang tắt", 403);
  }
  const ip = getClientIp(req);
  const rl = rateLimit(`mock-pay:${ip}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Dữ liệu không hợp lệ", 422);

  const order = await prisma.order.findUnique({
    where: { code: parsed.data.orderCode.toUpperCase() },
    include: { payment: true },
  });
  if (!order?.payment) return fail("Không tìm thấy đơn hàng", 404);
  if (!order.payment.isTest) {
    return fail("Đơn hàng này không phải giao dịch thử nghiệm", 403);
  }
  if (!["PAYOS", "VNPAY", "MOMO", "ZALOPAY"].includes(order.payment.method)) {
    return fail("Phương thức thanh toán không hỗ trợ mô phỏng", 400);
  }

  const success = parsed.data.outcome === "success";
  const txnId = `MOCK-${success ? "PAID" : "FAIL"}-${order.code}`;

  const result = await applyPaymentResult({
    provider: order.payment.method,
    providerOrderId: order.payment.providerOrderId || order.code,
    providerTxnId: txnId,
    amount: Number(order.payment.amount),
    success,
    message: success
      ? "Mô phỏng thanh toán thành công (chế độ thử nghiệm)"
      : "Mô phỏng thanh toán thất bại (chế độ thử nghiệm)",
    raw: { mock: true, orderCode: order.code, outcome: parsed.data.outcome },
    allowTestOnly: true,
  });

  if (!result.ok) return fail(result.message, 400);
  return ok({ ...result, orderCode: order.code });
}

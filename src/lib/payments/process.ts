import type { PaymentMethod } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { WebhookResult } from "./types";

export interface ProcessResult {
  ok: boolean;
  processed: boolean;
  duplicated?: boolean;
  message: string;
  orderCode?: string;
}

/**
 * Áp dụng kết quả thanh toán đã được xác thực (từ webhook hoặc chế độ mô phỏng).
 * - Kiểm tra phương thức, mã đơn và số tiền khớp tuyệt đối.
 * - Idempotent theo (paymentId, providerTxnId) nhờ unique index PaymentTransaction.providerTxnId.
 * - Chỉ cập nhật PAID sau khi xác thực chữ ký (hoặc chế độ test có kiểm soát).
 */
export async function applyPaymentResult(params: {
  provider: PaymentMethod | string;
  providerOrderId: string;
  providerTxnId: string;
  amount: number;
  success: boolean;
  message?: string;
  raw?: unknown;
  allowTestOnly?: boolean;
}): Promise<ProcessResult> {
  const { provider, providerOrderId, providerTxnId, amount, success } = params;

  if (!providerOrderId || !providerTxnId) {
    return { ok: false, processed: false, message: "Thiếu mã giao dịch hoặc mã đơn của cổng thanh toán" };
  }

  // Tìm payment theo providerOrderId, nếu không có thì thử theo mã đơn hàng
  let payment = await prisma.payment.findFirst({
    where: { providerOrderId, method: provider as PaymentMethod },
    include: { order: true },
  });
  if (!payment) {
    payment = await prisma.payment.findFirst({
      where: { method: provider as PaymentMethod, order: { code: providerOrderId } },
      include: { order: true },
    });
  }
  if (!payment) {
    return { ok: false, processed: false, message: "Không tìm thấy giao dịch tương ứng với cổng thanh toán" };
  }

  if (payment.method !== provider) {
    return { ok: false, processed: false, message: "Phương thức thanh toán không khớp" };
  }
  if (params.allowTestOnly && !payment.isTest) {
    return { ok: false, processed: false, message: "Giao dịch không thuộc chế độ thử nghiệm" };
  }
  if (!payment.isTest && Math.round(amount) !== Math.round(Number(payment.amount))) {
    return {
      ok: false,
      processed: false,
      message: `Số tiền thanh toán (${amount}) không khớp với đơn hàng (${Number(payment.amount)})`,
      orderCode: payment.order.code,
    };
  }

  // Đã xử lý trước đó → bỏ qua (chống webhook trùng lặp)
  if (payment.status === "PAID") {
    const existed = await prisma.paymentTransaction.findUnique({ where: { providerTxnId } });
    return {
      ok: true,
      processed: false,
      duplicated: true,
      message: existed
        ? "Giao dịch đã được xử lý trước đó"
        : "Đơn hàng đã được xác nhận thanh toán trước đó",
      orderCode: payment.order.code,
    };
  }

  // Đơn đã hủy/hết hạn → không tự ý đánh dấu đã thanh toán
  if (["CANCELLED", "REFUNDED", "RETURNED"].includes(payment.order.status)) {
    return {
      ok: false,
      processed: false,
      message: "Đơn hàng đã bị hủy hoặc hoàn trả, không thể ghi nhận thanh toán",
      orderCode: payment.order.code,
    };
  }

  const now = new Date();

  try {
    if (success) {
      const updated = await prisma.$transaction(async (tx) => {
        // Khóa idempotency: nếu providerTxnId đã tồn tại, unique sẽ ném lỗi P2002 và rollback
        await tx.paymentTransaction.create({
          data: {
            paymentId: payment!.id,
            provider: String(provider),
            providerTxnId,
            type: "WEBHOOK",
            amount: payment!.amount,
            status: "PAID",
            note: params.message || "Cổng thanh toán xác nhận thành công",
            rawPayload: params.raw ? (params.raw as Prisma.InputJsonValue) : undefined,
          },
        });

        const pay = await tx.payment.update({
          where: { id: payment!.id },
          data: { status: "PAID", paidAmount: payment!.amount, confirmedAt: now },
        });

        const order = await tx.order.findUnique({ where: { id: payment!.orderId } });
        if (!order) throw new Error("Không tìm thấy đơn hàng");

        const orderData: Prisma.OrderUpdateInput = { paymentStatus: "PAID", paidAt: now };
        let newStatus = order.status;
        if (order.status === "PENDING_PAYMENT") {
          newStatus = "PENDING_CONFIRMATION";
          orderData.status = newStatus;
        }
        const updatedOrder = await tx.order.update({ where: { id: order.id }, data: orderData });

        if (newStatus !== order.status) {
          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              fromStatus: order.status,
              toStatus: newStatus,
              note: `Thanh toán trực tuyến thành công (${provider})${payment!.isTest ? " [THỬ NGHIỆM]" : ""}`,
            },
          });
        }

        if (order.customerId) {
          await tx.customer.update({
            where: { id: order.customerId },
            data: { totalSpent: { increment: order.total } },
          });
        }
        return { pay, order: updatedOrder };
      });

      return {
        ok: true,
        processed: true,
        message: "Đã xác nhận thanh toán thành công",
        orderCode: updated.order.code,
      };
    }

    // Giao dịch thất bại (đã xác thực chữ ký)
    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.upsert({
        where: { providerTxnId },
        create: {
          paymentId: payment!.id,
          provider: String(provider),
          providerTxnId,
          type: "FAILED",
          amount: payment!.amount,
          status: "FAILED",
          note: params.message || "Cổng thanh toán báo giao dịch thất bại",
          rawPayload: params.raw ? (params.raw as Prisma.InputJsonValue) : undefined,
        },
        update: {},
      });
      await tx.payment.update({ where: { id: payment!.id }, data: { status: "FAILED" } });
    });

    return {
      ok: true,
      processed: true,
      message: "Đã ghi nhận giao dịch thất bại",
      orderCode: payment.order.code,
    };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      // Webhook trùng lặp (providerTxnId đã tồn tại) → coi như thành công, không xử lý lại
      return {
        ok: true,
        processed: false,
        duplicated: true,
        message: "Giao dịch đã được xử lý trước đó (webhook trùng lặp)",
        orderCode: payment.order.code,
      };
    }
    console.error("[payments/process]", (err as Error).message);
    return { ok: false, processed: false, message: "Lỗi xử lý giao dịch", orderCode: payment.order.code };
  }
}

export async function verifyAndApplyWebhook(
  provider: PaymentMethod | string,
  input: { rawBody: string; headers: Headers; query: URLSearchParams }
): Promise<ProcessResult> {
  const { getPaymentProvider } = await import("./index");
  const adapter = getPaymentProvider(provider);
  if (!adapter.supportsWebhook || !adapter.verifyWebhook) {
    return { ok: false, processed: false, message: "Cổng thanh toán này không hỗ trợ webhook" };
  }

  let result: WebhookResult;
  try {
    result = await adapter.verifyWebhook(input);
  } catch (err) {
    console.error("[webhook] Lỗi xác thực:", (err as Error).message);
    return { ok: false, processed: false, message: "Không xác thực được webhook" };
  }

  if (!result.verified) {
    return { ok: false, processed: false, message: result.message || "Chữ ký webhook không hợp lệ" };
  }

  return applyPaymentResult({
    provider,
    providerOrderId: result.providerOrderId,
    providerTxnId: result.providerTxnId,
    amount: result.amount,
    success: result.success,
    message: result.message,
    raw: result.raw,
  });
}

import { fail, getClientIp, ok } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { verifyAndApplyWebhook } from "@/lib/payments/process";
import { prisma } from "@/lib/db";

/**
 * POST /api/payments/webhook/[provider]
 * - Xác thực chữ ký bằng Payment Adapter (payOS: HMAC-SHA256 trên data đã sắp xếp).
 * - Kiểm tra mã đơn + số tiền, chống trùng lặp bằng providerTxnId unique.
 * - Chỉ webhook (hoặc admin xác nhận) mới được đánh dấu đã thanh toán — KHÔNG dựa vào URL chuyển hướng.
 */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const ip = getClientIp(req);
  const rl = rateLimit(`webhook:${ip}`, 300, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { provider } = await params;
  const providerId = provider.toUpperCase();

  if (!["PAYOS", "VNPAY", "MOMO", "ZALOPAY"].includes(providerId)) {
    return fail("Cổng thanh toán không hợp lệ", 404);
  }

  const rawBody = await req.text();
  const url = new URL(req.url);

  // Lưu log tối giản (không ghi khóa bí mật / dữ liệu thẻ) để đối soát
  const result = await verifyAndApplyWebhook(providerId, {
    rawBody,
    headers: req.headers,
    query: url.searchParams,
  });

  if (!result.ok) {
    console.warn(`[webhook ${providerId}] Từ chối: ${result.message}`);
    return fail(result.message, 400);
  }

  // Với payOS: trả về 200 + success true để cổng không gửi lại
  if (providerId === "PAYOS") {
    return ok({ success: true, code: "00", message: result.message, duplicated: !!result.duplicated });
  }
  return ok({ received: true, ...result });
}

/** Một số cổng (VNPay) gọi IPN bằng GET – hỗ trợ luôn */
export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  return POST(req, ctx);
}

/* Tránh cảnh báo unused import khi chỉ dùng prisma ở tương lai */
void prisma;

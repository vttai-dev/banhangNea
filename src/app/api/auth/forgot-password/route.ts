import crypto from "crypto";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`forgot:${ip}`, 5, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) return fail("Email không hợp lệ", 422);

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });

  // Luôn trả về cùng một thông báo để không lộ email nào tồn tại trong hệ thống
  const generic = {
    message: "Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được tạo.",
  };

  if (!user || !user.isActive) return ok(generic);

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 30 * 60_000);

  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash, expiresAt },
  });

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const resetUrl = `${siteUrl}/dat-lai-mat-khau?token=${rawToken}`;

  // Chưa tích hợp dịch vụ email trả phí: ghi link vào log máy chủ cho quản trị viên gửi thủ công.
  // Ở môi trường production, hãy nối SMTP/Resend và gửi email thay vì trả link về client.
  console.info(`[forgot-password] Yêu cầu đặt lại mật khẩu cho ${user.email}: ${resetUrl}`);

  if (process.env.NODE_ENV !== "production") {
    return ok({ ...generic, devResetUrl: resetUrl });
  }
  return ok(generic);
}

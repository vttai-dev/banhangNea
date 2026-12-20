import crypto from "crypto";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/password";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`reset:${ip}`, 10, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  }

  const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex");
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return fail("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn", 400);
  }

  const passwordHash = await hashPassword(parsed.data.password);

  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ]);

  return ok({ message: "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập." });
}

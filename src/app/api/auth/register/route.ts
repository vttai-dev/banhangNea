import crypto from "crypto";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/password";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`register:${ip}`, 10, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  }
  const { name, email, phone, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return fail("Email này đã được đăng ký", 409);

  const customerRole = await prisma.role.findUnique({ where: { name: "CUSTOMER" } });
  if (!customerRole) return fail("Hệ thống chưa được khởi tạo vai trò (hãy chạy seed)", 500);

  const passwordHash = await hashPassword(password);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        passwordHash,
        roleId: customerRole.id,
      },
    });
    await tx.customer.create({
      data: {
        userId: created.id,
        name,
        phone: phone || "",
        email,
      },
    });
    return created;
  });

  return ok({ id: user.id, email: user.email, name: user.name }, { status: 201 });
}

/* Tránh cảnh báo unused import khi tree-shake */
void crypto;

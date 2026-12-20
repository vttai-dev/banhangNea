import { prisma } from "@/lib/db";
import { fail, ok, readJson, requireUser } from "@/lib/api";
import { changePasswordSchema } from "@/lib/validation";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function POST(req: Request) {
  const { session, response } = await requireUser();
  if (response) return response;

  const body = await readJson(req);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  }

  const user = await prisma.user.findUnique({ where: { id: session!.user.id } });
  if (!user || !user.passwordHash) return fail("Tài khoản không tồn tại", 404);

  const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!valid) return fail("Mật khẩu hiện tại không đúng", 400);

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

  return ok({ message: "Đổi mật khẩu thành công" });
}

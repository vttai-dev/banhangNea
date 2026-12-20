import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, ok, readJson, requireUser } from "@/lib/api";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(0|\+84)\d{9,10}$/, "Số điện thoại không hợp lệ")
    .optional()
    .or(z.literal("")),
});

export async function GET() {
  const { session, response } = await requireUser();
  if (response) return response;

  const user = await prisma.user.findUnique({
    where: { id: session!.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      lastLoginAt: true,
      role: { select: { name: true, label: true } },
    },
  });
  if (!user) return fail("Không tìm thấy tài khoản", 404);
  return ok({ user });
}

export async function PATCH(req: Request) {
  const { session, response } = await requireUser();
  if (response) return response;

  const body = await readJson(req);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: session!.user.id },
      data: { name: parsed.data.name, phone: parsed.data.phone || null },
      select: { id: true, name: true, email: true, phone: true },
    });
    await tx.customer.updateMany({
      where: { userId: session!.user.id },
      data: { name: parsed.data.name, phone: parsed.data.phone || undefined },
    });
    return user;
  });

  return ok({ user: updated, message: "Cập nhật thông tin thành công" });
}

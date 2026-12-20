import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS, type RoleName } from "@/lib/rbac";
import { hashPassword } from "@/lib/password";
import { writeAuditLog } from "@/lib/audit";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  role: z.enum(["SUPER_ADMIN", "SALES_STAFF", "WAREHOUSE_STAFF", "ORDER_STAFF"]).optional(),
  isActive: z.boolean().optional(),
  newPassword: z
    .string()
    .min(8, "Mật khẩu tối thiểu 8 ký tự")
    .regex(/[A-Za-z]/, "Mật khẩu cần có chữ")
    .regex(/\d/, "Mật khẩu cần có số")
    .optional()
    .or(z.literal("")),
});

/** PATCH /api/admin/staff/[id] – đổi vai trò / khóa tài khoản / đặt lại mật khẩu */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.STAFF_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = updateSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  const d = parsed.data;

  const target = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!target) return fail("Không tìm thấy nhân viên", 404);

  // Không cho tự khóa / tự hạ quyền tài khoản đang đăng nhập
  if (id === session!.user.id && (d.isActive === false || (d.role && d.role !== "SUPER_ADMIN"))) {
    return fail("Không thể tự khóa hoặc tự hạ quyền tài khoản đang đăng nhập", 422);
  }

  // Đảm bảo luôn còn ít nhất 1 SUPER_ADMIN đang hoạt động
  if (target.role.name === "SUPER_ADMIN" && (d.role && d.role !== "SUPER_ADMIN" || d.isActive === false)) {
    const activeAdmins = await prisma.user.count({
      where: { role: { name: "SUPER_ADMIN" }, isActive: true, id: { not: id } },
    });
    if (activeAdmins === 0) return fail("Phải còn ít nhất một quản trị viên tối cao đang hoạt động", 422);
  }

  const data: Record<string, unknown> = {};
  if (d.name !== undefined) data.name = d.name;
  if (d.phone !== undefined) data.phone = d.phone || null;
  if (d.isActive !== undefined) data.isActive = d.isActive;
  if (d.role) {
    const role = await prisma.role.findUnique({ where: { name: d.role as RoleName } });
    if (!role) return fail("Vai trò không tồn tại", 422);
    data.roleId = role.id;
  }
  if (d.newPassword) data.passwordHash = await hashPassword(d.newPassword);

  const user = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, name: true, email: true, phone: true, isActive: true, role: { select: { name: true, label: true } } },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "staff.update",
    entity: "User",
    entityId: id,
    detail: { email: user.email, changes: Object.keys(data).filter((k) => k !== "passwordHash") },
    ip: getClientIp(req),
  });

  return ok({ user, message: "Đã cập nhật nhân viên" });
}

/** DELETE /api/admin/staff/[id] – vô hiệu hóa (không xóa cứng để giữ lịch sử) */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.STAFF_MANAGE);
  if (response) return response;
  const { id } = await params;

  if (id === session!.user.id) return fail("Không thể tự vô hiệu hóa tài khoản đang đăng nhập", 422);

  const target = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!target) return fail("Không tìm thấy nhân viên", 404);

  if (target.role.name === "SUPER_ADMIN") {
    const activeAdmins = await prisma.user.count({
      where: { role: { name: "SUPER_ADMIN" }, isActive: true, id: { not: id } },
    });
    if (activeAdmins === 0) return fail("Phải còn ít nhất một quản trị viên tối cao đang hoạt động", 422);
  }

  await prisma.user.update({ where: { id }, data: { isActive: false } });
  await writeAuditLog({
    userId: session!.user.id,
    action: "staff.deactivate",
    entity: "User",
    entityId: id,
    detail: { email: target.email },
    ip: getClientIp(req),
  });
  return ok({ message: "Đã vô hiệu hóa tài khoản nhân viên" });
}

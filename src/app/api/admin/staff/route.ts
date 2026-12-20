import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS, type RoleName } from "@/lib/rbac";
import { hashPassword } from "@/lib/password";
import { writeAuditLog } from "@/lib/audit";

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  password: z
    .string()
    .min(8, "Mật khẩu tối thiểu 8 ký tự")
    .regex(/[A-Za-z]/, "Mật khẩu cần có chữ")
    .regex(/\d/, "Mật khẩu cần có số"),
  role: z.enum(["SUPER_ADMIN", "SALES_STAFF", "WAREHOUSE_STAFF", "ORDER_STAFF"]),
});

/** GET /api/admin/staff – danh sách nhân viên */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.STAFF_MANAGE);
  if (response) return response;

  const staff = await prisma.user.findMany({
    where: { role: { name: { in: ["SUPER_ADMIN", "SALES_STAFF", "WAREHOUSE_STAFF", "ORDER_STAFF"] } } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      role: { select: { id: true, name: true, label: true } },
    },
  });
  return ok({ staff, roles: ROLE_LABELS });
}

/** POST /api/admin/staff – tạo tài khoản nhân viên */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.STAFF_MANAGE);
  if (response) return response;

  const parsed = createSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu nhân viên không hợp lệ", 422);
  }
  const d = parsed.data;

  const dup = await prisma.user.findUnique({ where: { email: d.email } });
  if (dup) return fail("Email đã tồn tại trong hệ thống", 409);

  const role = await prisma.role.findUnique({ where: { name: d.role as RoleName } });
  if (!role) return fail("Vai trò không tồn tại (hãy chạy seed)", 500);

  const passwordHash = await hashPassword(d.password);
  const user = await prisma.user.create({
    data: {
      name: d.name,
      email: d.email,
      phone: d.phone || null,
      passwordHash,
      roleId: role.id,
    },
    select: { id: true, name: true, email: true, phone: true, isActive: true, role: { select: { name: true, label: true } } },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "staff.create",
    entity: "User",
    entityId: user.id,
    detail: { email: user.email, role: user.role.name, permissions: ROLE_PERMISSIONS[d.role].length },
    ip: getClientIp(req),
  });

  return ok({ user, message: "Đã tạo tài khoản nhân viên" }, { status: 201 });
}

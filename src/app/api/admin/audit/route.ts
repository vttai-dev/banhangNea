import { prisma } from "@/lib/db";
import { ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";

/** GET /api/admin/audit?page=&entity=&userId= – nhật ký hoạt động quản trị */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.AUDIT_VIEW);
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 30)));
  const entity = searchParams.get("entity") || undefined;
  const userId = searchParams.get("userId") || undefined;

  const where = {
    ...(entity ? { entity } : {}),
    ...(userId ? { userId } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { name: true, email: true, role: { select: { label: true } } } } },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return ok({ items, total, page, pages: Math.ceil(total / limit), limit });
}

import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { bannerInputSchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

/** PATCH /api/admin/banners/[id] */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.CONTENT_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = bannerInputSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  const d = parsed.data;

  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) return fail("Không tìm thấy banner", 404);

  const banner = await prisma.banner.update({
    where: { id },
    data: {
      title: d.title,
      subtitle: d.subtitle || null,
      imageUrl: d.imageUrl,
      linkUrl: d.linkUrl || null,
      position: d.position ?? existing.position,
      sortOrder: d.sortOrder ?? existing.sortOrder,
      isActive: d.isActive ?? existing.isActive,
    },
  });

  await writeAuditLog({ userId: session!.user.id, action: "banner.update", entity: "Banner", entityId: id, ip: getClientIp(req) });
  return ok({ banner, message: "Đã cập nhật banner" });
}

/** DELETE /api/admin/banners/[id] */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.CONTENT_MANAGE);
  if (response) return response;
  const { id } = await params;
  await prisma.banner.delete({ where: { id } }).catch(() => null);
  await writeAuditLog({ userId: session!.user.id, action: "banner.delete", entity: "Banner", entityId: id, ip: getClientIp(req) });
  return ok({ message: "Đã xóa banner" });
}

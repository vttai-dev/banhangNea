import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { bannerInputSchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

/** GET /api/admin/banners */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.CONTENT_MANAGE);
  if (response) return response;
  const banners = await prisma.banner.findMany({
    orderBy: [{ position: "asc" }, { sortOrder: "asc" }],
  });
  return ok({ banners });
}

/** POST /api/admin/banners */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.CONTENT_MANAGE);
  if (response) return response;

  const parsed = bannerInputSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu banner không hợp lệ", 422);
  const d = parsed.data;

  const banner = await prisma.banner.create({
    data: {
      title: d.title,
      subtitle: d.subtitle || null,
      imageUrl: d.imageUrl,
      linkUrl: d.linkUrl || null,
      position: d.position ?? "HOME_HERO",
      sortOrder: d.sortOrder ?? 0,
      isActive: d.isActive ?? true,
    },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "banner.create",
    entity: "Banner",
    entityId: banner.id,
    detail: { title: banner.title },
    ip: getClientIp(req),
  });
  return ok({ banner, message: "Đã tạo banner" }, { status: 201 });
}

import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { categorySchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

/** GET /api/admin/categories */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.PRODUCTS_VIEW);
  if (response) return response;

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return ok({ categories });
}

/** POST /api/admin/categories */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.CATEGORIES_MANAGE);
  if (response) return response;

  const parsed = categorySchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu danh mục không hợp lệ", 422);
  }
  const d = parsed.data;

  const dup = await prisma.category.findUnique({ where: { slug: d.slug } });
  if (dup) return fail("Slug danh mục đã tồn tại", 409);

  const category = await prisma.category.create({
    data: {
      name: d.name,
      slug: d.slug,
      description: d.description || null,
      image: d.image || null,
      parentId: d.parentId || null,
      sortOrder: d.sortOrder ?? 0,
      isFeatured: d.isFeatured ?? false,
      isActive: d.isActive ?? true,
      seoTitle: d.seoTitle || d.name,
      seoDescription: d.seoDescription || null,
    },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "category.create",
    entity: "Category",
    entityId: category.id,
    detail: { name: category.name },
    ip: getClientIp(req),
  });

  return ok({ category, message: "Đã tạo danh mục" }, { status: 201 });
}

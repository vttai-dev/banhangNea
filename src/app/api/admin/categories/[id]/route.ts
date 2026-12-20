import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { categorySchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

/** PATCH /api/admin/categories/[id] */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.CATEGORIES_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = categorySchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  const d = parsed.data;

  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) return fail("Không tìm thấy danh mục", 404);
  if (d.parentId === id) return fail("Danh mục không thể là cha của chính nó", 422);

  const dup = await prisma.category.findFirst({ where: { slug: d.slug, id: { not: id } } });
  if (dup) return fail("Slug danh mục đã tồn tại", 409);

  const category = await prisma.category.update({
    where: { id },
    data: {
      name: d.name,
      slug: d.slug,
      description: d.description || null,
      image: d.image || null,
      parentId: d.parentId || null,
      sortOrder: d.sortOrder ?? existing.sortOrder,
      isFeatured: d.isFeatured ?? existing.isFeatured,
      isActive: d.isActive ?? existing.isActive,
      seoTitle: d.seoTitle || d.name,
      seoDescription: d.seoDescription || null,
    },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "category.update",
    entity: "Category",
    entityId: id,
    detail: { name: category.name },
    ip: getClientIp(req),
  });

  return ok({ category, message: "Đã cập nhật danh mục" });
}

/** DELETE /api/admin/categories/[id] – chặn xóa nếu còn sản phẩm hoặc danh mục con */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.CATEGORIES_MANAGE);
  if (response) return response;
  const { id } = await params;

  const [products, children] = await Promise.all([
    prisma.product.count({ where: { categoryId: id } }),
    prisma.category.count({ where: { parentId: id } }),
  ]);
  if (products > 0) return fail(`Danh mục còn ${products} sản phẩm, không thể xóa`, 409);
  if (children > 0) return fail("Danh mục còn danh mục con, không thể xóa", 409);

  await prisma.category.delete({ where: { id } }).catch(() => null);
  await writeAuditLog({
    userId: session!.user.id,
    action: "category.delete",
    entity: "Category",
    entityId: id,
    ip: getClientIp(req),
  });
  return ok({ message: "Đã xóa danh mục" });
}

import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { promotionInputSchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

function parseDate(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** PATCH /api/admin/promotions/[id] */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = promotionInputSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  const d = parsed.data;

  const existing = await prisma.promotion.findUnique({ where: { id } });
  if (!existing) return fail("Không tìm thấy khuyến mãi", 404);

  const dup = await prisma.promotion.findFirst({ where: { slug: d.slug, id: { not: id } } });
  if (dup) return fail("Slug khuyến mãi đã tồn tại", 409);

  const promotion = await prisma.$transaction(async (tx) => {
    await tx.promotionProduct.deleteMany({ where: { promotionId: id } });
    await tx.promotionCategory.deleteMany({ where: { promotionId: id } });
    await tx.promotionTier.deleteMany({ where: { promotionId: id } });
    return tx.promotion.update({
      where: { id },
      data: {
        name: d.name,
        slug: d.slug,
        type: d.type,
        description: d.description || null,
        discountPercent: d.discountPercent ?? null,
        discountAmount: d.discountAmount ?? null,
        minOrderValue: d.minOrderValue ?? null,
        minQuantity: d.minQuantity ?? null,
        isActive: d.isActive ?? existing.isActive,
        isFeatured: d.isFeatured ?? existing.isFeatured,
        startsAt: parseDate(d.startsAt ?? null),
        endsAt: parseDate(d.endsAt ?? null),
        image: d.image || null,
        giftProductId: d.type === "GIFT" ? (d.giftProductId || null) : null,
        products:
          d.type === "PRODUCT" || d.type === "COMBO"
            ? { create: (d.productIds ?? []).map((productId) => ({ productId })) }
            : undefined,
        categories:
          d.type === "CATEGORY"
            ? { create: (d.categoryIds ?? []).map((categoryId) => ({ categoryId })) }
            : undefined,
        tiers:
          d.tiers?.length
            ? {
                create: d.tiers.map((t, i) => ({
                  name: t.name || `Mua ${t.minQty}${t.maxQty ? `–${t.maxQty}` : "+"}`,
                  minQty: t.minQty,
                  maxQty: t.maxQty ?? null,
                  discountPercent: t.discountPercent,
                  sortOrder: i,
                })),
              }
            : undefined,
      },
      include: { tiers: true },
    });
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "promotion.update",
    entity: "Promotion",
    entityId: id,
    detail: { name: promotion.name },
    ip: getClientIp(req),
  });

  return ok({ promotion, message: "Đã cập nhật khuyến mãi" });
}

/** DELETE /api/admin/promotions/[id] */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;
  const { id } = await params;

  await prisma.promotion.delete({ where: { id } }).catch(() => null);
  await writeAuditLog({ userId: session!.user.id, action: "promotion.delete", entity: "Promotion", entityId: id, ip: getClientIp(req) });
  return ok({ message: "Đã xóa khuyến mãi" });
}

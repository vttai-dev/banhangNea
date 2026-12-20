import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { promotionInputSchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

/** GET /api/admin/promotions */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;

  const promotions = await prisma.promotion.findMany({
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    include: {
      products: { select: { productId: true, product: { select: { name: true } } } },
      categories: { select: { categoryId: true, category: { select: { name: true } } } },
      tiers: { orderBy: { minQty: "asc" } },
      giftProduct: { select: { id: true, name: true } },
    },
  });
  return ok({ promotions });
}

function parseDate(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** POST /api/admin/promotions */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;

  const parsed = promotionInputSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu khuyến mãi không hợp lệ", 422);
  }
  const d = parsed.data;

  const dup = await prisma.promotion.findUnique({ where: { slug: d.slug } });
  if (dup) return fail("Slug khuyến mãi đã tồn tại", 409);

  const promotion = await prisma.promotion.create({
    data: {
      name: d.name,
      slug: d.slug,
      type: d.type,
      description: d.description || null,
      discountPercent: d.discountPercent ?? null,
      discountAmount: d.discountAmount ?? null,
      minOrderValue: d.minOrderValue ?? null,
      minQuantity: d.minQuantity ?? null,
      isActive: d.isActive ?? true,
      isFeatured: d.isFeatured ?? false,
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

  await writeAuditLog({
    userId: session!.user.id,
    action: "promotion.create",
    entity: "Promotion",
    entityId: promotion.id,
    detail: { name: promotion.name, type: promotion.type },
    ip: getClientIp(req),
  });

  return ok({ promotion, message: "Đã tạo khuyến mãi" }, { status: 201 });
}

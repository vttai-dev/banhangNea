import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const tierSchema = z.object({
  name: z.string().trim().min(1).max(80),
  minQty: z.number().int().min(1),
  maxQty: z.number().int().min(1).nullable().optional(),
  discountPercent: z.number().min(0).max(100),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

/** GET /api/admin/tiers – cấu hình mua nhiều giảm giá (toàn cửa hàng) */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;
  const tiers = await prisma.promotionTier.findMany({
    where: { productId: null },
    orderBy: { minQty: "asc" },
  });
  return ok({ tiers });
}

/** POST /api/admin/tiers */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;

  const parsed = tierSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu tier không hợp lệ", 422);
  const d = parsed.data;
  if (d.maxQty != null && d.maxQty < d.minQty) {
    return fail("Số lượng tối đa phải lớn hơn hoặc bằng số lượng tối thiểu", 422);
  }

  const tier = await prisma.promotionTier.create({
    data: {
      name: d.name,
      minQty: d.minQty,
      maxQty: d.maxQty ?? null,
      discountPercent: d.discountPercent,
      isActive: d.isActive ?? true,
      sortOrder: d.sortOrder ?? d.minQty,
    },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "tier.create",
    entity: "PromotionTier",
    entityId: tier.id,
    detail: { name: tier.name, minQty: tier.minQty, maxQty: tier.maxQty, discountPercent: Number(tier.discountPercent) },
    ip: getClientIp(req),
  });

  return ok({ tier, message: "Đã thêm bậc giảm giá" }, { status: 201 });
}

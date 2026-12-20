import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const tierUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  minQty: z.number().int().min(1).optional(),
  maxQty: z.number().int().min(1).nullable().optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

/** PATCH /api/admin/tiers/[id] */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = tierUpdateSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Dữ liệu tier không hợp lệ", 422);

  const existing = await prisma.promotionTier.findUnique({ where: { id } });
  if (!existing) return fail("Không tìm thấy bậc giảm giá", 404);

  const tier = await prisma.promotionTier.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.minQty !== undefined ? { minQty: parsed.data.minQty } : {}),
      ...(parsed.data.maxQty !== undefined ? { maxQty: parsed.data.maxQty } : {}),
      ...(parsed.data.discountPercent !== undefined ? { discountPercent: parsed.data.discountPercent } : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
    },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "tier.update",
    entity: "PromotionTier",
    entityId: id,
    detail: { name: tier.name, isActive: tier.isActive },
    ip: getClientIp(req),
  });

  return ok({ tier, message: "Đã cập nhật bậc giảm giá" });
}

/** DELETE /api/admin/tiers/[id] */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;
  const { id } = await params;
  await prisma.promotionTier.delete({ where: { id } }).catch(() => null);
  await writeAuditLog({ userId: session!.user.id, action: "tier.delete", entity: "PromotionTier", entityId: id, ip: getClientIp(req) });
  return ok({ message: "Đã xóa bậc giảm giá" });
}

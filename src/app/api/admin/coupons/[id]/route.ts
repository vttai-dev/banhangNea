import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { couponInputSchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

function parseDate(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** PATCH /api/admin/coupons/[id] */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = couponInputSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
  const d = parsed.data;

  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) return fail("Không tìm thấy mã giảm giá", 404);

  const dup = await prisma.coupon.findFirst({ where: { code: d.code, id: { not: id } } });
  if (dup) return fail("Mã giảm giá đã tồn tại", 409);

  if (d.type === "PERCENT" && (d.value <= 0 || d.value > 100)) {
    return fail("Mã phần trăm phải có giá trị từ 1 đến 100", 422);
  }

  const coupon = await prisma.$transaction(async (tx) => {
    await tx.couponProduct.deleteMany({ where: { couponId: id } });
    await tx.couponCategory.deleteMany({ where: { couponId: id } });
    return tx.coupon.update({
      where: { id },
      data: {
        code: d.code,
        name: d.name,
        description: d.description || null,
        type: d.type,
        value: d.value,
        minOrderValue: d.minOrderValue ?? null,
        maxDiscount: d.type === "PERCENT" ? (d.maxDiscount ?? null) : null,
        usageLimit: d.usageLimit ?? null,
        perCustomerLimit: d.perCustomerLimit ?? null,
        appliesTo: d.appliesTo ?? "ALL",
        startsAt: parseDate(d.startsAt ?? null),
        endsAt: parseDate(d.endsAt ?? null),
        isActive: d.isActive ?? existing.isActive,
        products:
          d.appliesTo === "PRODUCTS" && d.productIds?.length
            ? { create: d.productIds.map((productId) => ({ productId })) }
            : undefined,
        categories:
          d.appliesTo === "CATEGORIES" && d.categoryIds?.length
            ? { create: d.categoryIds.map((categoryId) => ({ categoryId })) }
            : undefined,
      },
    });
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "coupon.update",
    entity: "Coupon",
    entityId: id,
    detail: { code: coupon.code },
    ip: getClientIp(req),
  });

  return ok({ coupon, message: "Đã cập nhật mã giảm giá" });
}

/** DELETE /api/admin/coupons/[id] */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const used = await prisma.order.count({ where: { couponId: id } });
  if (used > 0) return fail("Mã giảm giá đã được sử dụng trong đơn hàng, hãy khóa (tắt) thay vì xóa.", 409);

  await prisma.coupon.delete({ where: { id } }).catch(() => null);
  await writeAuditLog({ userId: session!.user.id, action: "coupon.delete", entity: "Coupon", entityId: id, ip: getClientIp(req) });
  return ok({ message: "Đã xóa mã giảm giá" });
}

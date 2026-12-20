import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { couponInputSchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

/** GET /api/admin/coupons */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;

  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      products: { select: { productId: true } },
      categories: { select: { categoryId: true } },
      _count: { select: { orders: true } },
    },
  });
  return ok({ coupons });
}

function parseDate(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** POST /api/admin/coupons */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.PROMOTIONS_MANAGE);
  if (response) return response;

  const parsed = couponInputSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu mã giảm giá không hợp lệ", 422);
  }
  const d = parsed.data;

  const dup = await prisma.coupon.findUnique({ where: { code: d.code } });
  if (dup) return fail("Mã giảm giá đã tồn tại", 409);

  if (d.type === "PERCENT" && (d.value <= 0 || d.value > 100)) {
    return fail("Mã phần trăm phải có giá trị từ 1 đến 100", 422);
  }
  if (d.type === "FIXED" && d.value <= 0) {
    return fail("Mã giảm tiền phải có giá trị lớn hơn 0", 422);
  }
  const startsAt = parseDate(d.startsAt ?? null);
  const endsAt = parseDate(d.endsAt ?? null);
  if (startsAt && endsAt && endsAt <= startsAt) {
    return fail("Thời gian kết thúc phải sau thời gian bắt đầu", 422);
  }

  const coupon = await prisma.coupon.create({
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
      startsAt,
      endsAt,
      isActive: d.isActive ?? true,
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

  await writeAuditLog({
    userId: session!.user.id,
    action: "coupon.create",
    entity: "Coupon",
    entityId: coupon.id,
    detail: { code: coupon.code, type: coupon.type },
    ip: getClientIp(req),
  });

  return ok({ coupon, message: "Đã tạo mã giảm giá" }, { status: 201 });
}

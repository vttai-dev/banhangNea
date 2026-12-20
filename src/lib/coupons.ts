import { prisma } from "@/lib/db";
import type { CouponAppliesTo, DiscountType, Prisma } from "@prisma/client";

export interface CouponLine {
  variantId: string;
  productId: string;
  categoryId: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CouponContext {
  lines: CouponLine[];
  subtotal: number;
  /** Tổng sau giảm giá "mua nhiều giảm giá" – cơ sở tính mã giảm giá */
  afterTier: number;
  shippingFee: number;
  userId?: string | null;
  phone?: string | null;
}

export interface CouponResult {
  valid: boolean;
  code: string;
  couponId?: string;
  type?: DiscountType;
  discount: number;
  shippingDiscount: number;
  message: string;
}

export async function getActiveTiers() {
  return prisma.promotionTier.findMany({
    where: { isActive: true, productId: null },
    orderBy: { minQty: "asc" },
  });
}

export async function validateCoupon(rawCode: string, ctx: CouponContext): Promise<CouponResult> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, code, discount: 0, shippingDiscount: 0, message: "Vui lòng nhập mã giảm giá" };
  }

  const coupon = await prisma.coupon.findUnique({
    where: { code },
    include: { products: { select: { productId: true } }, categories: { select: { categoryId: true } } },
  });

  const invalid = (message: string): CouponResult => ({
    valid: false,
    code,
    discount: 0,
    shippingDiscount: 0,
    message,
  });

  if (!coupon || !coupon.isActive) return invalid("Mã giảm giá không tồn tại hoặc đã bị khóa");

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) return invalid("Mã giảm giá chưa đến thời gian sử dụng");
  if (coupon.endsAt && coupon.endsAt < now) return invalid("Mã giảm giá đã hết hạn");
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    return invalid("Mã giảm giá đã hết lượt sử dụng");
  }

  // Giới hạn số lần sử dụng trên mỗi khách (đếm theo userId hoặc số điện thoại)
  if (coupon.perCustomerLimit != null && (ctx.userId || ctx.phone)) {
    const used = await prisma.order.count({
      where: {
        couponCode: code,
        status: { notIn: ["CANCELLED", "REFUNDED"] },
        OR: [
          ...(ctx.userId ? [{ userId: ctx.userId }] : []),
          ...(ctx.phone ? [{ shippingPhone: ctx.phone }] : []),
        ],
      },
    });
    if (used >= coupon.perCustomerLimit) {
      return invalid("Bạn đã sử dụng mã này đủ số lần cho phép");
    }
  }

  // Lọc các dòng hàng đủ điều kiện theo phạm vi áp dụng
  const appliesTo = coupon.appliesTo as CouponAppliesTo;
  let eligible = ctx.lines;
  if (appliesTo === "PRODUCTS") {
    const ids = new Set(coupon.products.map((p) => p.productId));
    eligible = ctx.lines.filter((l) => ids.has(l.productId));
  } else if (appliesTo === "CATEGORIES") {
    const ids = new Set(coupon.categories.map((c) => c.categoryId));
    eligible = ctx.lines.filter((l) => ids.has(l.categoryId));
  }

  if (appliesTo !== "ALL" && eligible.length === 0) {
    return invalid("Đơn hàng không có sản phẩm phù hợp với mã giảm giá này");
  }

  const eligibleTotal = eligible.reduce((s, l) => s + l.lineTotal, 0);
  // Tỷ lệ phần trăm của đơn đủ điều kiện so với tổng sau tier (để phân bổ giảm giá chính xác)
  const eligibleAfterTier =
    ctx.subtotal > 0 ? Math.round((ctx.afterTier * eligibleTotal) / ctx.subtotal) : 0;

  const minOrder = coupon.minOrderValue != null ? Number(coupon.minOrderValue) : 0;
  if (minOrder > 0 && eligibleTotal < minOrder) {
    const needed = Math.max(0, minOrder - eligibleTotal);
    return invalid(
      `Đơn hàng cần thêm ${new Intl.NumberFormat("vi-VN").format(needed)}₫ để áp dụng mã`
    );
  }

  const value = Number(coupon.value);

  if (coupon.type === "FREE_SHIPPING") {
    if (ctx.shippingFee <= 0) {
      return invalid("Đơn hàng đã được miễn phí vận chuyển");
    }
    return {
      valid: true,
      code,
      couponId: coupon.id,
      type: coupon.type,
      discount: 0,
      shippingDiscount: ctx.shippingFee,
      message: "Đã áp dụng mã miễn phí vận chuyển",
    };
  }

  if (coupon.type === "PERCENT") {
    let discount = Math.round((eligibleAfterTier * value) / 100);
    if (coupon.maxDiscount != null) {
      discount = Math.min(discount, Number(coupon.maxDiscount));
    }
    discount = Math.min(discount, ctx.afterTier);
    return {
      valid: true,
      code,
      couponId: coupon.id,
      type: coupon.type,
      discount,
      shippingDiscount: 0,
      message: `Đã áp dụng mã giảm ${value}%`,
    };
  }

  // FIXED
  const discount = Math.min(Math.round(value), eligibleAfterTier);
  return {
    valid: true,
    code,
    couponId: coupon.id,
    type: coupon.type,
    discount,
    shippingDiscount: 0,
    message: `Đã áp dụng mã giảm ${new Intl.NumberFormat("vi-VN").format(Math.round(value))}₫`,
  };
}

/** Tăng lượt dùng mã giảm giá một cách nguyên tử, trả false nếu đã hết lượt */
export async function consumeCouponAtomically(
  tx: Prisma.TransactionClient,
  couponId: string
): Promise<boolean> {
  const affected = await tx.$executeRaw`
    UPDATE "Coupon"
    SET "usedCount" = "usedCount" + 1, "updatedAt" = NOW()
    WHERE "id" = ${couponId}
      AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
  `;
  return affected === 1;
}

/** Giảm lượt dùng khi hủy đơn */
export async function releaseCoupon(
  tx: Prisma.TransactionClient,
  couponId: string
): Promise<void> {
  await tx.$executeRaw`
    UPDATE "Coupon"
    SET "usedCount" = GREATEST("usedCount" - 1, 0), "updatedAt" = NOW()
    WHERE "id" = ${couponId}
  `;
}

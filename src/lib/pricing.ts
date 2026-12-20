import type { Prisma } from "@prisma/client";

export interface TierRule {
  minQty: number;
  maxQty: number | null;
  discountPercent: number;
}

/** Chọn tier "mua nhiều giảm giá" phù hợp theo tổng số lượng sản phẩm */
export function findApplicableTier(totalQty: number, tiers: TierRule[]): TierRule | null {
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  let matched: TierRule | null = null;
  for (const tier of sorted) {
    if (totalQty >= tier.minQty && (tier.maxQty == null || totalQty <= tier.maxQty)) {
      matched = tier;
    }
  }
  return matched;
}

/** Giá bán hiệu lực của một biến thể (ưu tiên giá khuyến mãi) */
export function effectivePrice(variant: {
  price: Prisma.Decimal | number;
  salePrice?: Prisma.Decimal | number | null;
}): number {
  const sale = variant.salePrice != null ? Number(variant.salePrice) : 0;
  const price = Number(variant.price);
  return sale > 0 && sale < price ? sale : price;
}

/** Giá gốc hiển thị để gạch ngang */
export function originalPrice(variant: {
  price: Prisma.Decimal | number;
  originalPrice?: Prisma.Decimal | number | null;
  salePrice?: Prisma.Decimal | number | null;
}): number {
  if (variant.originalPrice != null && Number(variant.originalPrice) > 0) {
    return Number(variant.originalPrice);
  }
  if (variant.salePrice != null && Number(variant.salePrice) > 0 && Number(variant.salePrice) < Number(variant.price)) {
    return Number(variant.price);
  }
  return Number(variant.price);
}

export interface PriceLine {
  variantId: string;
  unitPrice: number;
  originalUnitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CartTotals {
  subtotal: number;
  totalQty: number;
  tierDiscount: number;
  tierName: string | null;
  tierPercent: number;
}

export function calculateTotals(
  lines: PriceLine[],
  tiers: (TierRule & { name?: string })[]
): CartTotals {
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const totalQty = lines.reduce((s, l) => s + l.quantity, 0);
  const tier = findApplicableTier(totalQty, tiers);
  const tierPercent = tier?.discountPercent ?? 0;
  const tierDiscount = Math.round((subtotal * tierPercent) / 100);
  return {
    subtotal,
    totalQty,
    tierDiscount,
    tierPercent,
    tierName: tier && "name" in tier ? ((tier as { name?: string }).name ?? null) : null,
  };
}

/** Làm tròn tiền VND về bội số 1000 để hiển thị đẹp */
export function roundVnd(n: number): number {
  return Math.max(0, Math.round(n / 1000) * 1000);
}

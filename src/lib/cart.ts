import { prisma } from "@/lib/db";
import { calculateTotals, effectivePrice, originalPrice, type PriceLine } from "@/lib/pricing";
import { getActiveTiers, validateCoupon } from "@/lib/coupons";
import { getShippingSettings } from "@/lib/settings";
import { getShippingQuote as quoteShipping } from "@/lib/shipping";

export interface CartLine {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  sku: string;
  image: string | null;
  categoryId: string;
  originalUnitPrice: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stockAvailable: number;
  weightGram: number;
}

export interface RawCartItem {
  variantId: string;
  quantity: number;
}

export interface ResolvedCart {
  lines: CartLine[];
  issues: string[];
}

/** Đọc giỏ hàng từ DB, kiểm tra trạng thái sản phẩm, tồn kho và tính lại giá ở server */
export async function resolveCart(items: RawCartItem[]): Promise<ResolvedCart> {
  const issues: string[] = [];
  if (!items.length) return { lines: [], issues };

  const variantIds = [...new Set(items.map((i) => i.variantId))];
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: {
      product: {
        include: {
          images: { where: { isPrimary: true }, take: 1, select: { url: true, thumbUrl: true } },
        },
      },
      inventory: true,
    },
  });

  const byId = new Map(variants.map((v) => [v.id, v]));
  const lines: CartLine[] = [];

  for (const item of items) {
    const v = byId.get(item.variantId);
    if (!v) {
      issues.push("Một sản phẩm trong giỏ không còn tồn tại và đã bị bỏ khỏi giỏ hàng.");
      continue;
    }
    const p = v.product;
    if (!v.isActive || !["ACTIVE", "OUT_OF_STOCK"].includes(p.status)) {
      issues.push(`"${p.name}" hiện không còn kinh doanh và đã bị bỏ khỏi giỏ hàng.`);
      continue;
    }
    const stockAvailable = Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0));
    if (stockAvailable <= 0) {
      issues.push(`"${p.name} – ${v.name}" đã hết hàng.`);
      continue;
    }
    const quantity = Math.min(item.quantity, stockAvailable);
    if (quantity < item.quantity) {
      issues.push(
        `"${p.name} – ${v.name}" chỉ còn ${stockAvailable} sản phẩm, số lượng đã được điều chỉnh.`
      );
    }

    const unitPrice = effectivePrice(v);
    const origUnit = originalPrice(v);

    lines.push({
      variantId: v.id,
      productId: p.id,
      productSlug: p.slug,
      productName: p.name,
      variantName: v.name,
      sku: v.sku,
      image: v.image || p.images[0]?.thumbUrl || p.images[0]?.url || null,
      categoryId: p.categoryId,
      originalUnitPrice: origUnit,
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
      stockAvailable,
      weightGram: p.weightGram,
    });
  }

  return { lines, issues };
}

export interface CartSummary {
  lines: CartLine[];
  issues: string[];
  subtotal: number;
  totalQty: number;
  tierDiscount: number;
  tierPercent: number;
  tierName: string | null;
  couponCode: string;
  couponValid: boolean;
  couponDiscount: number;
  couponMessage: string;
  shippingOriginalFee: number;
  shippingFee: number;
  shippingDiscount: number;
  freeShip: boolean;
  estimatedDelivery: string;
  total: number;
  couponId: string | null;
}

export interface SummaryOptions {
  items: RawCartItem[];
  couponCode?: string | null;
  province?: string | null;
  userId?: string | null;
  phone?: string | null;
  /** Dùng khi checkout đã có quote vận chuyển riêng */
  shipping?: { fee: number; originalFee: number; freeShip: boolean; estimatedDelivery: string } | null;
}

/** Tính toàn bộ đơn hàng ở server: giá, tier, mã giảm giá, phí ship, tổng cộng */
export async function summarizeCart(opts: SummaryOptions): Promise<CartSummary> {
  const { lines, issues } = await resolveCart(opts.items);
  const tiers = await getActiveTiers();

  const priceLines: PriceLine[] = lines.map((l) => ({
    variantId: l.variantId,
    unitPrice: l.unitPrice,
    originalUnitPrice: l.originalUnitPrice,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
  }));
  const totals = calculateTotals(
    priceLines,
    tiers.map((t) => ({
      minQty: t.minQty,
      maxQty: t.maxQty,
      discountPercent: Number(t.discountPercent),
      name: t.name,
    }))
  );

  // Phí vận chuyển
  const shippingConfig = await getShippingSettings();
  const totalWeight = lines.reduce((s, l) => s + l.weightGram * l.quantity, 0);
  let shipping = opts.shipping;
  if (!shipping) {
    const quote = await quoteShipping(
      {
        province: opts.province || "",
        weightGram: totalWeight,
        subtotal: totals.subtotal - totals.tierDiscount,
      },
      shippingConfig
    );
    shipping = {
      fee: quote.fee,
      originalFee: quote.originalFee,
      freeShip: quote.freeShip,
      estimatedDelivery: quote.estimatedDelivery,
    };
  }

  const afterTier = Math.max(0, totals.subtotal - totals.tierDiscount);

  let couponDiscount = 0;
  let shippingDiscount = 0;
  let couponValid = false;
  let couponMessage = "";
  let couponId: string | null = null;
  const code = (opts.couponCode || "").trim().toUpperCase();

  if (code) {
    const result = await validateCoupon(code, {
      lines: lines.map((l) => ({
        variantId: l.variantId,
        productId: l.productId,
        categoryId: l.categoryId,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
        lineTotal: l.lineTotal,
      })),
      subtotal: totals.subtotal,
      afterTier,
      shippingFee: shipping.fee,
      userId: opts.userId,
      phone: opts.phone,
    });
    couponValid = result.valid;
    couponMessage = result.message;
    if (result.valid) {
      couponId = result.couponId ?? null;
      couponDiscount = result.discount;
      shippingDiscount = result.shippingDiscount;
    }
  }

  const shippingFee = Math.max(0, shipping.fee - shippingDiscount);
  const total = Math.max(0, afterTier - couponDiscount + shippingFee);

  return {
    lines,
    issues,
    subtotal: totals.subtotal,
    totalQty: totals.totalQty,
    tierDiscount: totals.tierDiscount,
    tierPercent: totals.tierPercent,
    tierName: totals.tierName,
    couponCode: code,
    couponValid,
    couponDiscount,
    couponMessage,
    shippingOriginalFee: shipping.originalFee,
    shippingFee,
    shippingDiscount,
    freeShip: shipping.freeShip,
    estimatedDelivery: shipping.estimatedDelivery,
    total,
    couponId,
  };
}

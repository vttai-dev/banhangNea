import { prisma } from "@/lib/db";

let seq = 0;

export function uniqueSuffix(): string {
  seq += 1;
  return `${Date.now().toString(36)}${seq}${Math.floor(Math.random() * 1000)}`;
}

export function testPhone(): string {
  // Số điện thoại test bắt đầu bằng 0999 để dễ dọn dẹp
  return `0999${String(Math.floor(Math.random() * 900000) + 100000)}`;
}

export interface TestProduct {
  productId: string;
  variantId: string;
  sku: string;
}

export async function createTestProduct(opts: { price?: number; cost?: number; stock?: number; weightGram?: number; salePrice?: number | null } = {}): Promise<TestProduct> {
  const uniq = uniqueSuffix();
  const category = await prisma.category.upsert({
    where: { slug: "test-category-integration" },
    create: { name: "Danh mục test", slug: "test-category-integration", isActive: false },
    update: {},
  });
  const product = await prisma.product.create({
    data: {
      name: `Sản phẩm test ${uniq}`,
      slug: `sp-test-${uniq}`,
      sku: `TST-${uniq}`,
      categoryId: category.id,
      price: opts.price ?? 100000,
      salePrice: opts.salePrice ?? null,
      originalPrice: opts.salePrice ? (opts.price ?? 100000) : null,
      costPrice: opts.cost ?? 60000,
      status: "ACTIVE",
      weightGram: opts.weightGram ?? 300,
      searchText: `san pham test ${uniq}`,
      variants: {
        create: [
          {
            sku: `TST-${uniq}-A`,
            name: "Mặc định",
            price: opts.price ?? 100000,
            salePrice: opts.salePrice ?? null,
            originalPrice: opts.salePrice ? (opts.price ?? 100000) : null,
            sortOrder: 0,
            inventory: { create: { quantity: opts.stock ?? 10, reserved: 0, lowStockThreshold: 2 } },
          },
        ],
      },
    },
    include: { variants: true },
  });
  return { productId: product.id, variantId: product.variants[0].id, sku: product.variants[0].sku };
}

export const TEST_TIER_IDS: string[] = [];

/**
 * Đảm bảo có cấu hình tier “mua nhiều giảm giá” chuẩn (2–3: 3%, 4–9: 5%, ≥10: 10%).
 * Nếu DB đã có tier (từ seed) thì dùng luôn; nếu chưa thì tạo và ghi lại để dọn dẹp sau.
 */
export async function ensureTiers(): Promise<void> {
  const existing = await prisma.promotionTier.findMany({ where: { isActive: true, productId: null } });
  const hasStandard =
    existing.some((t) => t.minQty === 2 && t.maxQty === 3 && Number(t.discountPercent) === 3) &&
    existing.some((t) => t.minQty === 4 && t.maxQty === 9 && Number(t.discountPercent) === 5) &&
    existing.some((t) => t.minQty === 10 && t.maxQty === null && Number(t.discountPercent) === 10);
  if (hasStandard) return;

  const created = await Promise.all([
    prisma.promotionTier.create({ data: { name: "TEST Mua 2–3 món", minQty: 2, maxQty: 3, discountPercent: 3, isActive: true, isSample: true, sortOrder: 1 } }),
    prisma.promotionTier.create({ data: { name: "TEST Mua 4–9 món", minQty: 4, maxQty: 9, discountPercent: 5, isActive: true, isSample: true, sortOrder: 2 } }),
    prisma.promotionTier.create({ data: { name: "TEST Mua từ 10 món", minQty: 10, maxQty: null, discountPercent: 10, isActive: true, isSample: true, sortOrder: 3 } }),
  ]);
  TEST_TIER_IDS.push(...created.map((t) => t.id));
}

export async function cleanupTestData(opts: {
  orderIds?: string[];
  productIds?: string[];
  couponIds?: string[];
  phones?: string[];
  extraTierIds?: string[];
}) {
  if (opts.orderIds?.length) {
    await prisma.order.deleteMany({ where: { id: { in: opts.orderIds } } });
  }
  if (opts.productIds?.length) {
    await prisma.product.deleteMany({ where: { id: { in: opts.productIds } } });
  }
  if (opts.couponIds?.length) {
    await prisma.coupon.deleteMany({ where: { id: { in: opts.couponIds } } });
  }
  if (opts.phones?.length) {
    await prisma.customer.deleteMany({ where: { phone: { in: opts.phones } } });
  }
  await prisma.customer.deleteMany({ where: { phone: { startsWith: "0999" } } });
  const tiers = [...TEST_TIER_IDS, ...(opts.extraTierIds ?? [])];
  if (tiers.length) {
    await prisma.promotionTier.deleteMany({ where: { id: { in: tiers } } });
    TEST_TIER_IDS.length = 0;
  }
}

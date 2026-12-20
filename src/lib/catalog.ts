import { Prisma, type ProductStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeVi } from "@/lib/utils";

export const productCardSelect = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  price: true,
  originalPrice: true,
  salePrice: true,
  status: true,
  isFeatured: true,
  soldCount: true,
  ratingAvg: true,
  ratingCount: true,
  createdAt: true,
  shortDescription: true,
  category: { select: { id: true, name: true, slug: true } },
  images: {
    orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }],
    take: 2,
    select: { url: true, thumbUrl: true, smUrl: true, alt: true, width: true, height: true },
  },
  variants: {
    where: { isActive: true },
    orderBy: { sortOrder: "asc" as const },
    select: {
      id: true,
      name: true,
      color: true,
      size: true,
      price: true,
      salePrice: true,
      originalPrice: true,
      image: true,
      inventory: { select: { quantity: true, reserved: true } },
    },
  },
} satisfies Prisma.ProductSelect;

export type ProductCard = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

export interface ProductListParams {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  color?: string;
  inStock?: boolean;
  sale?: boolean;
  featured?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
  includeOutOfStock?: boolean;
}

export interface ProductListResult {
  items: ProductCard[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

/** Điều kiện hiển thị sản phẩm trên cửa hàng: ACTIVE và đã đến giờ đăng */
export function publicProductWhere(): Prisma.ProductWhereInput {
  return {
    status: "ACTIVE",
    OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }],
  };
}

function priceRangeWhere(min?: number, max?: number): Prisma.ProductWhereInput | null {
  if (min == null && max == null) return null;
  const range: Prisma.DecimalFilter = {};
  if (min != null) range.gte = min;
  if (max != null) range.lte = max;
  return {
    OR: [
      { salePrice: { not: null, ...range } },
      { salePrice: null, price: range },
    ],
  };
}

export async function listProducts(params: ProductListParams): Promise<ProductListResult> {
  const limit = Math.min(Math.max(params.limit ?? 12, 1), 48);
  const page = Math.max(params.page ?? 1, 1);

  const and: Prisma.ProductWhereInput[] = [publicProductWhere()];

  if (params.featured) and.push({ isFeatured: true });
  if (params.sale) and.push({ salePrice: { not: null } });

  if (params.category) {
    // Hỗ trợ cả slug con: lấy danh mục con nếu là danh mục cha
    const cat = await prisma.category.findUnique({
      where: { slug: params.category },
      select: { id: true, children: { select: { id: true } } },
    });
    if (!cat) {
      return { items: [], total: 0, page, pages: 0, limit };
    }
    const ids = [cat.id, ...cat.children.map((c) => c.id)];
    and.push({ categoryId: { in: ids } });
  }

  const priceWhere = priceRangeWhere(params.minPrice, params.maxPrice);
  if (priceWhere) and.push(priceWhere);

  if (params.color) {
    and.push({
      variants: {
        some: { isActive: true, color: { contains: params.color, mode: "insensitive" } },
      },
    });
  }

  if (params.inStock) {
    and.push({
      variants: {
        some: { isActive: true, inventory: { quantity: { gt: 0 } } },
      },
    });
  }

  if (params.q && params.q.trim()) {
    const tokens = normalizeVi(params.q).split(" ").filter(Boolean).slice(0, 6);
    const rawTokens = params.q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
    if (tokens.length) {
      and.push({
        AND: tokens.map((t) => ({
          OR: [
            { searchText: { contains: t } },
            ...rawTokens.map((r) => ({ name: { contains: r, mode: "insensitive" as const } })),
          ],
        })),
      });
    }
  }

  const where: Prisma.ProductWhereInput = { AND: and };

  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
    { isFeatured: "desc" },
    { soldCount: "desc" },
    { createdAt: "desc" },
  ];
  switch (params.sort) {
    case "price_asc":
      orderBy = [{ salePrice: { sort: "asc", nulls: "last" } }, { price: "asc" }];
      break;
    case "price_desc":
      orderBy = [{ salePrice: { sort: "desc", nulls: "last" } }, { price: "desc" }];
      break;
    case "popular":
      orderBy = [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { soldCount: "desc" }];
      break;
    case "bestseller":
      orderBy = [{ soldCount: "desc" }, { createdAt: "desc" }];
      break;
    case "newest":
      orderBy = [{ createdAt: "desc" }];
      break;
    case "name_asc":
      orderBy = [{ name: "asc" }];
      break;
  }

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      select: productCardSelect,
    }),
    prisma.product.count({ where }),
  ]);

  return { items, total, page, pages: Math.ceil(total / limit), limit };
}

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: { slug, ...publicProductWhere() },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      brand: { select: { id: true, name: true, slug: true } },
      variants: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: { inventory: true },
      },
      images: {
        orderBy: [{ sortOrder: "asc" }, { isPrimary: "desc" }],
        include: { variant: { select: { id: true, name: true } } },
      },
      videos: { orderBy: { sortOrder: "asc" } },
      relatedTo: {
        take: 8,
        select: {
          related: {
            select: productCardSelect,
          },
        },
      },
    },
  });
  if (!product) return null;

  // Chỉ trả sản phẩm liên quan đang kinh doanh
  const related = product.relatedTo
    .map((r) => r.related)
    .filter((p) => p.status === "ACTIVE");

  return { ...product, related };
}

export async function getRelatedFallback(categoryId: string, excludeId: string, take = 8) {
  return prisma.product.findMany({
    where: { ...publicProductWhere(), categoryId, id: { not: excludeId } },
    orderBy: [{ soldCount: "desc" }, { createdAt: "desc" }],
    take,
    select: productCardSelect,
  });
}

export async function getCategoriesPublic() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
}

export async function getFeaturedCategories(take = 8) {
  return prisma.category.findMany({
    where: { isActive: true, isFeatured: true, parentId: null },
    orderBy: [{ sortOrder: "asc" }],
    take,
    include: { _count: { select: { products: true } } },
  });
}

export async function getFilterFacets() {
  const [colors, priceAgg] = await Promise.all([
    prisma.productVariant.findMany({
      where: { isActive: true, color: { not: null } },
      distinct: ["color"],
      select: { color: true },
      orderBy: { color: "asc" },
    }),
    prisma.product.aggregate({
      where: publicProductWhere(),
      _min: { price: true },
      _max: { price: true },
    }),
  ]);
  return {
    colors: colors.map((c) => c.color).filter((c): c is string => !!c && c.trim().length > 0),
    minPrice: Number(priceAgg._min.price ?? 0),
    maxPrice: Number(priceAgg._max.price ?? 0),
  };
}

export async function suggestProducts(q: string, take = 6): Promise<ProductCard[]> {
  const query = q.trim();
  if (query.length < 1) return [];
  const tokens = normalizeVi(query).split(" ").filter(Boolean).slice(0, 4);
  const and: Prisma.ProductWhereInput[] = [publicProductWhere()];
  if (tokens.length) {
    and.push({
      AND: tokens.map((t) => ({
        OR: [
          { searchText: { contains: t } },
          { name: { contains: query, mode: "insensitive" } },
        ],
      })),
    });
  }
  return prisma.product.findMany({
    where: { AND: and },
    orderBy: [{ soldCount: "desc" }, { createdAt: "desc" }],
    take,
    select: productCardSelect,
  });
}

/** Tự động đăng các sản phẩm hẹn giờ đã đến thời điểm */
export async function publishDueScheduledProducts(): Promise<number> {
  const res = await prisma.product.updateMany({
    where: { status: "SCHEDULED", publishedAt: { lte: new Date() } },
    data: { status: "ACTIVE" },
  });
  return res.count;
}

export async function getActiveBanners(position?: "HOME_HERO" | "HOME_MIDDLE" | "HOME_BOTTOM" | "CATEGORY") {
  const now = new Date();
  return prisma.banner.findMany({
    where: {
      isActive: true,
      ...(position ? { position } : {}),
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}

export async function getActivePromotions() {
  const now = new Date();
  return prisma.promotion.findMany({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    include: {
      products: { take: 4, select: { product: { select: productCardSelect } } },
      categories: { select: { categoryId: true } },
    },
  });
}

/** Sản phẩm khuyến mãi (đang giảm giá) */
export async function getSaleProducts(take = 8, page = 1, limit?: number) {
  return listProducts({ sale: true, sort: "bestseller", page, limit: limit ?? take });
}

export async function getPublicStats() {
  const [products, orders, customers] = await Promise.all([
    prisma.product.count({ where: publicProductWhere() }),
    prisma.order.count({ where: { status: { notIn: ["CANCELLED"] } } }),
    prisma.customer.count(),
  ]);
  return { products, orders, customers };
}

export function isProductPurchasable(status: ProductStatus): boolean {
  return status === "ACTIVE" || status === "OUT_OF_STOCK";
}

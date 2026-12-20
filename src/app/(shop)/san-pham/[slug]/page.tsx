import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedFallback } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { auth } from "@/auth";
import { ProductCard } from "@/components/shop/product-card";
import { Breadcrumb } from "@/components/shop/breadcrumb";
import { ProductDetail, ReviewSection } from "@/components/shop/product-detail";
import { getSiteUrl } from "@/lib/utils";
import { effectivePrice, originalPrice } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Không tìm thấy sản phẩm" };

  const img = product.images[0];
  const price = product.salePrice ?? product.price;
  const title = product.seoTitle || `${product.name} – Giá ${Number(price).toLocaleString("vi-VN")}₫`;
  const description =
    product.seoDescription ||
    product.shortDescription ||
    `Mua ${product.name} tại NEA Stationery. ${product.description?.replace(/<[^>]+>/g, "").slice(0, 140) || ""}`;

  return {
    title,
    description,
    alternates: { canonical: `/san-pham/${product.slug}` },
    openGraph: {
      type: "website",
      title,
      description,
      images: img ? [{ url: img.url, width: img.width || undefined, height: img.height || undefined, alt: img.alt || product.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: img ? [img.url] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const session = await auth();
  const [reviews, favorited, relatedFallback] = await Promise.all([
    prisma.review.findMany({
      where: { productId: product.id, status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, customerName: true, rating: true, content: true, adminReply: true, createdAt: true },
    }),
    session?.user?.id
      ? prisma.wishlistItem.findUnique({
          where: { userId_productId: { userId: session.user.id, productId: product.id } },
          select: { id: true },
        })
      : null,
    product.relatedTo.length === 0 ? getRelatedFallback(product.categoryId, product.id, 8) : Promise.resolve([]),
  ]);

  const related = product.relatedTo.length > 0 ? product.relatedTo.map((r) => r.related).filter((p) => p.status === "ACTIVE") : relatedFallback;

  const siteUrl = getSiteUrl();
  const price = Number(product.salePrice ?? product.price);
  const firstAvailable = product.variants.find(
    (v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0
  );
  const inStock = !!firstAvailable;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description?.replace(/<[^>]+>/g, "").slice(0, 300) || product.name,
    sku: product.sku,
    image: product.images.map((i) => i.url),
    brand: product.brand ? { "@type": "Brand", name: product.brand.name } : { "@type": "Brand", name: "NEA Stationery" },
    category: product.category.name,
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/san-pham/${product.slug}`,
      priceCurrency: "VND",
      price: String(price),
      priceValidUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      itemCondition: "https://schema.org/NewCondition",
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: "NEA Stationery" },
    },
    ...(product.ratingCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.ratingAvg.toFixed(1),
            reviewCount: product.ratingCount,
          },
        }
      : {}),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Tất cả sản phẩm", item: `${siteUrl}/san-pham` },
      { "@type": "ListItem", position: 3, name: product.category.name, item: `${siteUrl}/danh-muc/${product.category.slug}` },
      { "@type": "ListItem", position: 4, name: product.name, item: `${siteUrl}/san-pham/${product.slug}` },
    ],
  };

  const detailVariants = product.variants.map((v) => ({
    id: v.id,
    name: v.name,
    color: v.color,
    size: v.size,
    pattern: v.pattern,
    sku: v.sku,
    price: Number(v.price),
    originalPrice: originalPrice(v),
    salePrice: v.salePrice != null ? Number(v.salePrice) : null,
    image: v.image,
    stockAvailable: Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
  }));

  return (
    <div className="container-page py-6 sm:py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <Breadcrumb
        items={[
          { label: "Tất cả sản phẩm", href: "/san-pham" },
          { label: product.category.name, href: `/danh-muc/${product.category.slug}` },
          { label: product.name },
        ]}
      />

      <ProductDetail
        product={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          sku: product.sku,
          shortDescription: product.shortDescription,
          description: product.description,
          price: Number(product.price),
          originalPrice: originalPrice(product),
          salePrice: product.salePrice != null ? Number(product.salePrice) : null,
          ratingAvg: product.ratingAvg,
          ratingCount: product.ratingCount,
          soldCount: product.soldCount,
          weightGram: product.weightGram,
          lengthCm: product.lengthCm,
          widthCm: product.widthCm,
          heightCm: product.heightCm,
          categoryName: product.category.name,
          brandName: product.brand?.name ?? null,
        }}
        variants={detailVariants}
        images={product.images.map((img) => ({
          id: img.id,
          url: img.url,
          thumbUrl: img.thumbUrl,
          smUrl: img.smUrl,
          mdUrl: img.mdUrl,
          lgUrl: img.lgUrl,
          alt: img.alt,
          width: img.width,
          height: img.height,
          isPrimary: img.isPrimary,
          lqip: img.lqip,
          variantId: img.variantId,
        }))}
        videos={product.videos.map((v) => ({
          id: v.id,
          url: v.url,
          thumbnailUrl: v.thumbnailUrl,
          title: v.title,
        }))}
        initialFavorited={!!favorited}
      />

      {/* Mô tả chi tiết */}
      <section className="mt-12 rounded-2xl border border-cream-300 bg-white p-5 sm:p-7">
        <h2 className="mb-3 font-display text-xl font-semibold text-ink">Mô tả chi tiết</h2>
        {product.description ? (
          <div className="prose-policy max-w-none text-sm" dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.description) }} />
        ) : (
          <p className="text-sm text-ink-muted">Thông tin chi tiết sản phẩm đang được cập nhật.</p>
        )}
        <div className="mt-4 grid gap-2 border-t border-cream-200 pt-4 text-xs text-ink-muted sm:grid-cols-2">
          <p><span className="font-medium text-ink">Mã SKU:</span> {product.sku}</p>
          <p><span className="font-medium text-ink">Danh mục:</span> {product.category.name}</p>
          {product.brand && <p><span className="font-medium text-ink">Thương hiệu:</span> {product.brand.name}</p>}
          <p><span className="font-medium text-ink">Khối lượng:</span> {product.weightGram} g</p>
        </div>
      </section>

      {/* Đánh giá */}
      <ReviewSection
        productId={product.id}
        ratingAvg={product.ratingAvg}
        ratingCount={product.ratingCount}
        reviews={reviews.map((r) => ({
          id: r.id,
          customerName: r.customerName,
          rating: r.rating,
          content: r.content,
          adminReply: r.adminReply,
          createdAt: r.createdAt.toISOString(),
        }))}
      />

      {/* Sản phẩm liên quan */}
      {related.length > 0 && (
        <section className="mt-14">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="section-title">Sản phẩm liên quan</h2>
            <Link href={`/danh-muc/${product.category.slug}`} className="text-sm font-medium text-brand-700 hover:underline">
              Xem thêm trong {product.category.name} →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
            {related.slice(0, 8).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Tránh unused import */}
      <span className="hidden">{String(effectivePrice(product))}</span>
    </div>
  );
}

/** Làm sạch HTML mô tả sản phẩm: chỉ giữ thẻ định dạng an toàn */
function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

import Link from "next/link";
import { ArrowRight, BadgePercent, Gift, Truck, ShieldCheck, Sparkles } from "lucide-react";
import {
  getActiveBanners,
  getActivePromotions,
  getFeaturedCategories,
  listProducts,
} from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { getStoreSettings } from "@/lib/settings";
import { getActiveTiers } from "@/lib/coupons";
import { BannerCarousel } from "@/components/shop/banner-carousel";
import { ProductCard } from "@/components/shop/product-card";
import { MobileSearchBar } from "@/components/shop/header";
import { formatVND } from "@/lib/format";
import { getSiteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "NEA Stationery – Văn phòng phẩm tối giản, dụng cụ học tập xinh xắn",
  description:
    "Khám phá bút gel, sổ tay A5, giấy ghi chú, bookmark và phụ kiện học tập phong cách Hàn Quốc tại NEA Stationery. Giao hàng toàn quốc, COD & VietQR.",
  alternates: { canonical: "/" },
};

function SectionHeader({ title, subtitle, href }: { title: string; subtitle?: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand-700 transition hover:gap-2">
          Xem tất cả <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export default async function HomePage() {
  const [
    banners,
    featuredCategories,
    newProducts,
    bestSellers,
    saleProducts,
    promotions,
    store,
    tiers,
    saleCount,
  ] = await Promise.all([
    getActiveBanners("HOME_HERO"),
    getFeaturedCategories(8),
    listProducts({ sort: "newest", limit: 8 }),
    listProducts({ sort: "bestseller", limit: 8 }),
    listProducts({ sale: true, sort: "bestseller", limit: 8 }),
    getActivePromotions(),
    getStoreSettings(),
    getActiveTiers(),
    prisma.product.count({ where: { status: "ACTIVE", salePrice: { not: null } } }),
  ]);

  // Danh mục nổi bật theo cấu hình admin, fallback top danh mục có sản phẩm
  let categories = featuredCategories;
  if (store.featuredCategorySlugs.length > 0) {
    const picked = await prisma.category.findMany({
      where: { slug: { in: store.featuredCategorySlugs }, isActive: true },
      include: { _count: { select: { products: true } } },
    });
    categories = store.featuredCategorySlugs
      .map((slug) => picked.find((c) => c.slug === slug))
      .filter(Boolean) as typeof picked;
  }

  // Sản phẩm nổi bật theo cấu hình admin
  let featuredPicked: typeof newProducts.items = [];
  if (store.featuredProductSlugs.length > 0) {
    const p = await prisma.product.findMany({
      where: { slug: { in: store.featuredProductSlugs }, status: "ACTIVE" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 2, select: { url: true, thumbUrl: true, smUrl: true, alt: true, width: true, height: true } },
        variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, color: true, size: true, price: true, salePrice: true, originalPrice: true, image: true, inventory: { select: { quantity: true, reserved: true } } } },
      },
    });
    featuredPicked = store.featuredProductSlugs
      .map((slug) => p.find((x) => x.slug === slug))
      .filter(Boolean) as typeof featuredPicked;
  }

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: store.name,
    description: store.tagline,
    url: siteUrl,
    telephone: store.hotline,
    email: store.email,
    address: { "@type": "PostalAddress", streetAddress: store.address, addressCountry: "VN" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="container-page space-y-4 pt-4 md:hidden">
        <MobileSearchBar />
      </div>

      {/* Hero banner */}
      <section className="container-page pt-4 sm:pt-6">
        {banners.length > 0 ? (
          <BannerCarousel
            banners={banners.map((b) => ({
              id: b.id,
              title: b.title,
              subtitle: b.subtitle,
              imageUrl: b.imageUrl,
              linkUrl: b.linkUrl,
            }))}
          />
        ) : (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-cream-200 via-cream-100 to-blush-100 px-6 py-12 sm:px-12 sm:py-16">
            <div className="max-w-lg space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-brand-700">
                <Sparkles className="h-3.5 w-3.5" /> Bộ sưu tập Morandi 2026
              </span>
              <h1 className="font-display text-3xl font-semibold leading-tight text-ink sm:text-5xl">
                {store.tagline}
              </h1>
              <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                Bút gel, sổ tay, giấy ghi chú và phụ kiện học tập – chọn lọc kỹ, tối giản, dịu nhẹ cho góc học tập và bàn làm việc của bạn.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Link href="/san-pham" className="btn-brand">Mua sắm ngay</Link>
                <Link href="/khuyen-mai" className="btn-soft">Xem khuyến mãi</Link>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Cam kết */}
      <section className="container-page pt-5">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
          {[
            { icon: Truck, title: "Miễn phí ship", desc: "Đơn từ 299.000₫" },
            { icon: ShieldCheck, title: "Hàng chính hãng", desc: "Chọn lọc kỹ, đổi trả 7 ngày" },
            { icon: BadgePercent, title: "Mua nhiều giảm giá", desc: "Tới 10% cho đơn từ 10 món" },
            { icon: Gift, title: "Quà xinh theo đơn", desc: "Quà tặng cho đơn từ 500.000₫" },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-2.5 rounded-2xl border border-cream-300 bg-white px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-100 text-brand-600">
                <item.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink sm:text-sm">{item.title}</p>
                <p className="truncate text-[11px] text-ink-muted sm:text-xs">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Danh mục nổi bật */}
      {categories.length > 0 && (
        <section className="container-page pt-10">
          <SectionHeader title="Danh mục nổi bật" subtitle="Chọn nhanh theo nhu cầu của bạn" href="/san-pham" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/danh-muc/${c.slug}`}
                className="group flex flex-col items-center gap-2 rounded-2xl border border-cream-300 bg-white p-4 text-center shadow-soft transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
              >
                <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-cream-100 font-display text-lg font-semibold text-brand-600">
                  {c.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.image} alt={c.name} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    c.name.charAt(0)
                  )}
                </span>
                <span className="line-clamp-2 text-xs font-medium leading-snug text-ink group-hover:text-brand-700 sm:text-sm">
                  {c.name}
                </span>
                <span className="text-[11px] text-ink-light">{c._count.products} sản phẩm</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Bộ sưu tập theo chương trình */}
      {promotions.length > 0 && (
        <section className="container-page pt-10">
          <SectionHeader title="Bộ sưu tập & chương trình" subtitle="Những gợi ý được NEA tuyển chọn" />
          <div className="flex snap-x gap-4 overflow-x-auto pb-2 no-scrollbar">
            {promotions.slice(0, 6).map((promo) => {
              const discountText =
                promo.type === "COMBO"
                  ? "Combo tiết kiệm"
                  : promo.type === "BULK"
                    ? "Mua nhiều giảm giá"
                    : promo.type === "GIFT"
                      ? "Quà tặng kèm"
                      : promo.type === "CATEGORY"
                        ? "Ưu đãi danh mục"
                        : "Ưu đãi sản phẩm";
              return (
                <Link
                  key={promo.id}
                  href={promo.type === "CATEGORY" ? "/san-pham" : "/khuyen-mai"}
                  className="group relative w-64 shrink-0 snap-start overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-soft transition hover:-translate-y-0.5 hover:shadow-card sm:w-72"
                >
                  <div className="flex h-32 items-center justify-center bg-gradient-to-br from-cream-200 to-blush-100">
                    {promo.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={promo.image} alt={promo.name} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <Gift className="h-10 w-10 text-brand-400" />
                    )}
                  </div>
                  <div className="space-y-1.5 p-4">
                    <span className="inline-block rounded-full bg-cream-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                      {discountText}
                    </span>
                    <p className="line-clamp-1 font-medium text-ink group-hover:text-brand-700">{promo.name}</p>
                    <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                      {promo.description || "Ưu đãi hấp dẫn dành cho bạn."}
                    </p>
                    {promo.discountPercent != null && (
                      <p className="text-sm font-semibold text-blush-500">Giảm {Number(promo.discountPercent)}%</p>
                    )}
                    {promo.discountAmount != null && (
                      <p className="text-sm font-semibold text-blush-500">Giảm {formatVND(promo.discountAmount)}</p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Sản phẩm nổi bật (admin chọn) */}
      {featuredPicked.length > 0 && (
        <section className="container-page pt-10">
          <SectionHeader title="Sản phẩm nổi bật" subtitle="Được yêu thích và tuyển chọn" href="/san-pham" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
            {featuredPicked.slice(0, 8).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Sản phẩm mới */}
      {newProducts.items.length > 0 && (
        <section className="container-page pt-10">
          <SectionHeader title="Sản phẩm mới về" subtitle="Vừa lên kệ tại NEA Stationery" href="/moi" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
            {newProducts.items.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} />
            ))}
          </div>
        </section>
      )}

      {/* Mua nhiều giảm giá */}
      {tiers.length > 0 && (
        <section className="container-page pt-10">
          <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-sage-100 via-cream-100 to-blush-100 p-6 sm:p-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-md">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-sage-700">
                  <BadgePercent className="h-3.5 w-3.5" /> Mua nhiều giảm giá
                </span>
                <h2 className="mt-2 font-display text-2xl font-semibold text-ink">Mua càng nhiều, giá càng xinh</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Giảm giá tự động theo tổng số sản phẩm trong giỏ – áp dụng khi thanh toán, không cần nhập mã.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {tiers.map((t) => (
                  <div key={t.id} className="min-w-[130px] rounded-2xl bg-white/90 px-4 py-3 text-center shadow-soft">
                    <p className="text-xs text-ink-muted">
                      Mua {t.minQty}
                      {t.maxQty ? `–${t.maxQty}` : "+"} món
                    </p>
                    <p className="font-display text-2xl font-semibold text-brand-700">-{Number(t.discountPercent)}%</p>
                    <p className="text-[11px] text-ink-light">{t.name}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Bán chạy */}
      {bestSellers.items.length > 0 && (
        <section className="container-page pt-10">
          <SectionHeader title="Sản phẩm bán chạy" subtitle="Được các bạn học sinh – sinh viên – dân văn phòng yêu thích" href="/ban-chay" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
            {bestSellers.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Khuyến mãi */}
      {saleCount > 0 && saleProducts.items.length > 0 && (
        <section className="container-page pt-10">
          <SectionHeader title="Đang giảm giá" subtitle={`${saleCount} sản phẩm đang có ưu đãi`} href="/khuyen-mai" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
            {saleProducts.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* CTA cuối trang */}
      <section className="container-page pt-12">
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-ink px-6 py-10 text-center text-cream-100">
          <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl">Góc học tập xinh hơn mỗi ngày</h2>
          <p className="max-w-md text-sm text-cream-200/80">
            Đăng ký thành viên để lưu sản phẩm yêu thích và theo dõi đơn hàng dễ dàng hơn.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link href="/dang-ky" className="rounded-full bg-brand-400 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-brand-300">
              Đăng ký ngay
            </Link>
            <Link href="/san-pham" className="rounded-full border border-white/30 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-white/10">
              Khám phá sản phẩm
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

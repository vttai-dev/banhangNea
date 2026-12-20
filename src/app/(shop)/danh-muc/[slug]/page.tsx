import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CatalogView } from "@/components/shop/catalog-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await prisma.category.findFirst({ where: { slug, isActive: true } });
  if (!category) return { title: "Danh mục không tồn tại" };
  return {
    title: category.seoTitle || `${category.name} – NEA Stationery`,
    description:
      category.seoDescription ||
      category.description ||
      `Mua ${category.name.toLowerCase()} chính hãng tại NEA Stationery. Giao hàng toàn quốc, COD & VietQR.`,
    alternates: { canonical: `/danh-muc/${category.slug}` },
    openGraph: {
      title: category.seoTitle || category.name,
      description: category.seoDescription || category.description || undefined,
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  const category = await prisma.category.findFirst({ where: { slug, isActive: true } });
  if (!category) notFound();

  const basePath = `/danh-muc/${category.slug}`;

  return (
    <CatalogView
      title={category.name}
      description={category.description || undefined}
      basePath={basePath}
      searchParams={sp}
      fixed={{ category: category.slug }}
      breadcrumb={[{ label: "Tất cả sản phẩm", href: "/san-pham" }, { label: category.name }]}
      hideCategoryFilter
      showSaleFilter
    />
  );
}

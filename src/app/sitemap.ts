import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { getSiteUrl } from "@/lib/utils";
import { DEFAULT_PAGES } from "@/lib/settings";
import { publicProductWhere } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const now = new Date();

  const staticPaths = ["", "/san-pham", "/khuyen-mai", "/ban-chay", "/moi", "/gioi-thieu", "/lien-he", "/tra-cuu-don-hang"];
  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${base}${p}`,
    lastModified: now,
    changeFrequency: p === "" ? "daily" : "weekly",
    priority: p === "" ? 1 : 0.7,
  }));

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: publicProductWhere(),
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 5000,
    }),
    prisma.category.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const productEntries: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${base}/san-pham/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const categoryEntries: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${base}/danh-muc/${c.slug}`,
    lastModified: c.updatedAt,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const policyEntries: MetadataRoute.Sitemap = Object.keys(DEFAULT_PAGES).map((slug) => ({
    url: `${base}/chinh-sach/${slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.3,
  }));

  return [...staticEntries, ...categoryEntries, ...productEntries, ...policyEntries];
}

import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const q = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  return {
    title: q ? `Tìm kiếm “${q}”` : "Tìm kiếm sản phẩm",
    description: "Tìm kiếm văn phòng phẩm, bút viết, sổ tay tại NEA Stationery – hỗ trợ tiếng Việt có dấu và không dấu.",
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = Array.isArray(sp.q) ? sp.q[0] : sp.q;

  return (
    <CatalogView
      title={q ? `Kết quả tìm kiếm: “${q}”` : "Tìm kiếm sản phẩm"}
      description="Hỗ trợ tìm kiếm tiếng Việt có dấu và không dấu. Nhập từ khóa vào ô bên dưới để tìm lại."
      basePath="/tim-kiem"
      searchParams={sp}
      breadcrumb={[{ label: "Tìm kiếm" }, ...(q ? [{ label: q }] : [])]}
      showSaleFilter
      showMobileSearch
    />
  );
}

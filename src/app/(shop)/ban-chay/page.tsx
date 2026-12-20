import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";

export const metadata: Metadata = {
  title: "Sản phẩm bán chạy – Được yêu thích nhất",
  description: "Những sản phẩm văn phòng phẩm bán chạy nhất tại NEA Stationery – được học sinh, sinh viên tin chọn.",
  alternates: { canonical: "/ban-chay" },
};

export default async function BestSellerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <CatalogView
      title="Sản phẩm bán chạy"
      description="Top sản phẩm được khách hàng của NEA yêu thích và mua nhiều nhất."
      basePath="/ban-chay"
      searchParams={sp}
      fixed={{ sort: "bestseller" }}
      breadcrumb={[{ label: "Bán chạy" }]}
      showSaleFilter
    />
  );
}

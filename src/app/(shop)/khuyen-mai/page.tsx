import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";

export const metadata: Metadata = {
  title: "Sản phẩm khuyến mãi – Giảm giá văn phòng phẩm",
  description: "Các sản phẩm văn phòng phẩm, sổ tay, bút viết đang giảm giá tại NEA Stationery. Số lượng có hạn.",
  alternates: { canonical: "/khuyen-mai" },
};

export default async function SalePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <CatalogView
      title="Sản phẩm khuyến mãi"
      description="Những món đồ xinh xắn đang có giá ưu đãi – nhanh tay kẻo lỡ nhé!"
      basePath="/khuyen-mai"
      searchParams={sp}
      fixed={{ sale: true, sort: "bestseller" }}
      breadcrumb={[{ label: "Khuyến mãi" }]}
      hideFilters
    />
  );
}

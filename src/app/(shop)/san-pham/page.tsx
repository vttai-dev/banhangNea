import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";

export const metadata: Metadata = {
  title: "Tất cả sản phẩm – Văn phòng phẩm, bút viết, sổ tay",
  description:
    "Khám phá toàn bộ văn phòng phẩm, bút viết, sổ tay, giấy ghi chú, bookmark và phụ kiện học tập tại NEA Stationery. Lọc theo danh mục, giá, màu sắc.",
  alternates: { canonical: "/san-pham" },
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <CatalogView
      title="Tất cả sản phẩm"
      description="Văn phòng phẩm, dụng cụ học tập, bút viết, sổ tay và phụ kiện – chọn lọc theo phong cách tối giản Hàn Quốc."
      basePath="/san-pham"
      searchParams={sp}
      breadcrumb={[{ label: "Tất cả sản phẩm" }]}
      showSaleFilter
    />
  );
}

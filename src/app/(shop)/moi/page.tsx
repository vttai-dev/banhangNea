import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";

export const metadata: Metadata = {
  title: "Sản phẩm mới – Vừa lên kệ",
  description: "Những sản phẩm văn phòng phẩm, sổ tay, bút viết mới nhất vừa lên kệ tại NEA Stationery.",
  alternates: { canonical: "/moi" },
};

export default async function NewProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <CatalogView
      title="Sản phẩm mới về"
      description="Những món đồ mới nhất vừa được NEA tuyển chọn và lên kệ."
      basePath="/moi"
      searchParams={sp}
      fixed={{ sort: "newest" }}
      breadcrumb={[{ label: "Mới về" }]}
      showSaleFilter
    />
  );
}

import type { Metadata } from "next";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { ProductList } from "@/components/admin/product-list";

export const metadata: Metadata = { title: "Sản phẩm" };

export default async function AdminProductsPage() {
  const session = await auth();
  const canManage = hasPermission(session?.user?.permissions, PERMISSIONS.PRODUCTS_MANAGE);
  return <ProductList canManage={canManage} />;
}

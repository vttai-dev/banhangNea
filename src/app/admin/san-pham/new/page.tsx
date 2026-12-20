import type { Metadata } from "next";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { ProductForm } from "@/components/admin/product-form";

export const metadata: Metadata = { title: "Thêm sản phẩm" };

export default async function AdminNewProductPage() {
  const session = await auth();
  const canViewCost = hasPermission(session?.user?.permissions, PERMISSIONS.COST_VIEW);
  const canManageMedia = hasPermission(session?.user?.permissions, PERMISSIONS.MEDIA_MANAGE);
  return <ProductForm productId={null} canViewCost={canViewCost} canManageMedia={canManageMedia} />;
}

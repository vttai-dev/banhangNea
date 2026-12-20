import type { Metadata } from "next";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { CategoryManager } from "@/components/admin/category-manager";

export const metadata: Metadata = { title: "Danh mục" };

export default async function AdminCategoriesPage() {
  const session = await auth();
  const canManage = hasPermission(session?.user?.permissions, PERMISSIONS.CATEGORIES_MANAGE);
  return <CategoryManager canManage={canManage} />;
}

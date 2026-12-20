import type { Metadata } from "next";
import { Suspense } from "react";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { InventoryManager } from "@/components/admin/inventory-manager";

export const metadata: Metadata = { title: "Kho hàng" };

export default async function AdminInventoryPage() {
  const session = await auth();
  const canManage = hasPermission(session?.user?.permissions, PERMISSIONS.INVENTORY_MANAGE);
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-cream-100" />}>
      <InventoryManager canManage={canManage} />
    </Suspense>
  );
}

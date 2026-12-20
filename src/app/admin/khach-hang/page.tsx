import type { Metadata } from "next";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { CustomerManager } from "@/components/admin/customer-manager";

export const metadata: Metadata = { title: "Khách hàng" };

export default async function AdminCustomersPage() {
  const session = await auth();
  const canManage = hasPermission(session?.user?.permissions, PERMISSIONS.CUSTOMERS_MANAGE);
  return <CustomerManager canManage={canManage} />;
}

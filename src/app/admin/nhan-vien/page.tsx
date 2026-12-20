import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { StaffManager } from "@/components/admin/staff-manager";

export const metadata: Metadata = { title: "Nhân viên & phân quyền" };

export default async function AdminStaffPage() {
  const session = await auth();
  if (!hasPermission(session?.user?.permissions, PERMISSIONS.STAFF_MANAGE)) redirect("/admin");
  return <StaffManager />;
}

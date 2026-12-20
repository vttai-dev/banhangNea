import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { AuditView } from "@/components/admin/audit-view";

export const metadata: Metadata = { title: "Nhật ký hoạt động" };

export default async function AdminAuditPage() {
  const session = await auth();
  if (!hasPermission(session?.user?.permissions, PERMISSIONS.AUDIT_VIEW)) redirect("/admin");
  return <AuditView />;
}

import type { Metadata } from "next";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { AppearanceManager } from "@/components/admin/appearance-manager";

export const metadata: Metadata = { title: "Giao diện & nội dung" };

export default async function AdminAppearancePage() {
  const session = await auth();
  const canManageContent = hasPermission(session?.user?.permissions, PERMISSIONS.CONTENT_MANAGE);
  const canManageSettings = hasPermission(session?.user?.permissions, PERMISSIONS.SETTINGS_MANAGE);
  return <AppearanceManager canManageContent={canManageContent} canManageSettings={canManageSettings} />;
}

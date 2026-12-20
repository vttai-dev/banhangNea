import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { SettingsManager } from "@/components/admin/settings-manager";

export const metadata: Metadata = { title: "Cài đặt" };

export default async function AdminSettingsPage() {
  const session = await auth();
  if (!hasPermission(session?.user?.permissions, PERMISSIONS.SETTINGS_MANAGE)) redirect("/admin");
  return <SettingsManager />;
}

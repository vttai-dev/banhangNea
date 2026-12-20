import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStaffRole } from "@/lib/rbac";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: { default: "Quản trị", template: "%s | NEA Admin" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/dang-nhap?callbackUrl=/admin");
  if (!isStaffRole(session.user.role)) redirect("/");

  return (
    <AdminShell
      user={{
        id: session.user.id,
        name: session.user.name || "Nhân viên",
        email: session.user.email || "",
        role: session.user.role,
        permissions: session.user.permissions || [],
      }}
    >
      {children}
    </AdminShell>
  );
}

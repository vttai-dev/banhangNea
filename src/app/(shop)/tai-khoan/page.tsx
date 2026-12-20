import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { AccountView } from "@/components/shop/account-view";
import { ROLE_LABELS, type RoleName } from "@/lib/rbac";

export const metadata: Metadata = {
  title: "Tài khoản của tôi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/dang-nhap?callbackUrl=/tai-khoan");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      role: { select: { name: true, label: true } },
    },
  });
  if (!user) redirect("/dang-nhap");

  return (
    <AccountView
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        createdAt: user.createdAt.toISOString(),
        role: { name: user.role.name, label: ROLE_LABELS[user.role.name as RoleName] ?? user.role.label },
      }}
    />
  );
}

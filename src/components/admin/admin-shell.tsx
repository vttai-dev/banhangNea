"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Boxes,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  Palette,
  Percent,
  ScrollText,
  Settings,
  ShoppingCart,
  Store,
  Tags,
  Users,
  UserCog,
  X,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PERMISSIONS, ROLE_LABELS, hasPermission, type RoleName } from "@/lib/rbac";
import { cn } from "@/lib/utils";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
}

const MENU: {
  group: string;
  items: { href: string; label: string; icon: React.ElementType; permission?: string; exact?: boolean }[];
}[] = [
  {
    group: "Tổng quan",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_VIEW, exact: true },
      { href: "/admin/nhat-ky", label: "Nhật ký hoạt động", icon: ScrollText, permission: PERMISSIONS.AUDIT_VIEW },
    ],
  },
  {
    group: "Bán hàng",
    items: [
      { href: "/admin/don-hang", label: "Đơn hàng", icon: ShoppingCart, permission: PERMISSIONS.ORDERS_VIEW },
      { href: "/admin/san-pham", label: "Sản phẩm", icon: Package, permission: PERMISSIONS.PRODUCTS_VIEW },
      { href: "/admin/danh-muc", label: "Danh mục", icon: FolderTree, permission: PERMISSIONS.PRODUCTS_VIEW },
      { href: "/admin/kho", label: "Kho hàng", icon: Boxes, permission: PERMISSIONS.INVENTORY_VIEW },
      { href: "/admin/khach-hang", label: "Khách hàng", icon: Users, permission: PERMISSIONS.CUSTOMERS_VIEW },
      { href: "/admin/danh-gia", label: "Đánh giá", icon: MessageSquareText, permission: PERMISSIONS.PRODUCTS_VIEW },
    ],
  },
  {
    group: "Marketing & nội dung",
    items: [
      { href: "/admin/khuyen-mai", label: "Khuyến mãi", icon: Percent, permission: PERMISSIONS.PROMOTIONS_MANAGE },
      { href: "/admin/media", label: "Thư viện Media", icon: ImageIcon, permission: PERMISSIONS.MEDIA_MANAGE },
      { href: "/admin/giao-dien", label: "Giao diện & nội dung", icon: Palette, permission: PERMISSIONS.CONTENT_MANAGE },
    ],
  },
  {
    group: "Hệ thống",
    items: [
      { href: "/admin/cai-dat", label: "Cài đặt", icon: Settings, permission: PERMISSIONS.SETTINGS_MANAGE },
      { href: "/admin/nhan-vien", label: "Nhân viên & phân quyền", icon: UserCog, permission: PERMISSIONS.STAFF_MANAGE },
    ],
  },
];

export function AdminShell({ user, children }: { user: AdminUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleMenu = MENU.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.permission || hasPermission(user.permissions, i.permission)),
  })).filter((g) => g.items.length > 0);

  function active(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b border-cream-300 px-5">
        <Link href="/admin" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 font-display text-lg font-semibold text-white">N</span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-base font-semibold text-ink">NEA Admin</span>
            <span className="text-[10px] uppercase tracking-[0.16em] text-ink-light">Quản trị cửa hàng</span>
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto p-3">
        {visibleMenu.map((group) => (
          <div key={group.group}>
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-light">{group.group}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = active(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200 ease-soft",
                      isActive
                        ? "bg-brand-500 text-white shadow-sm"
                        : "text-ink hover:bg-cream-200/70"
                    )}
                  >
                    <item.icon className={cn("h-4 w-4", isActive ? "text-white" : "text-brand-500")} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-cream-300 p-3">
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-muted transition-colors duration-200 ease-soft hover:bg-cream-200/70 hover:text-ink"
        >
          <Store className="h-4 w-4 text-brand-500" /> Xem cửa hàng
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream-100/60">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-cream-300 bg-[#FBF7F1] lg:block">
        {sidebar}
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-cream-300 bg-[#FBF7F1] px-4 lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <button className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-cream-200" aria-label="Mở menu quản trị">
              <Menu className="h-5 w-5" />
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SheetTitle className="sr-only">Menu quản trị</SheetTitle>
            {sidebar}
          </SheetContent>
        </Sheet>
        <Link href="/admin" className="font-display text-base font-semibold text-ink">NEA Admin</Link>
      </header>

      <div className="lg:pl-64">
        {/* Topbar desktop */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-cream-300 bg-cream-50/85 px-6 backdrop-blur lg:flex">
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <BarChart3 className="h-4 w-4 text-brand-500" />
            <span>Xin chào, <b className="text-ink">{user.name}</b> — {ROLE_LABELS[user.role as RoleName] ?? user.role}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" target="_blank" className="rounded-full px-3 py-1.5 text-xs font-medium text-brand-700 transition hover:bg-cream-200">
              Xem cửa hàng ↗
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1400px]">
            {/* User bar trên mobile */}
            <div className="mb-4 flex items-center justify-between gap-2 lg:hidden">
              <p className="text-xs text-ink-muted">
                Xin chào, <b className="text-ink">{user.name}</b>
              </p>
              <UserMenu user={user} />
            </div>
            <div className="mb-4 hidden justify-end lg:flex">
              <UserMenu user={user} />
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function UserMenu({ user }: { user: AdminUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 rounded-full border border-cream-300 bg-white px-2.5 py-1.5 text-sm shadow-sm transition hover:bg-cream-50" aria-label="Menu tài khoản">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-xs font-semibold text-white">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <span className="hidden max-w-[140px] truncate font-medium sm:inline">{user.name}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
          <span className="block truncate text-xs font-normal text-ink-muted">{user.email}</span>
          <span className="mt-1 inline-block rounded-full bg-cream-200 px-2 py-0.5 text-[10px] font-medium text-brand-800">
            {ROLE_LABELS[user.role as RoleName] ?? user.role}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/tai-khoan">Tài khoản cá nhân</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/tai-khoan/yeu-thich"><Tags className="h-4 w-4" /> Sản phẩm yêu thích</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => signOut({ callbackUrl: "/dang-nhap" })} className="text-red-600 focus:bg-red-50">
          <LogOut className="h-4 w-4" /> Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

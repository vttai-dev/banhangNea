import Link from "next/link";
import { Heart, History, UserRound } from "lucide-react";

const LINKS = [
  { href: "/tai-khoan", label: "Thông tin tài khoản", icon: UserRound },
  { href: "/tai-khoan/lich-su-mua-hang", label: "Lịch sử mua hàng", icon: History },
  { href: "/tai-khoan/yeu-thich", label: "Sản phẩm yêu thích", icon: Heart },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-page py-6 sm:py-8">
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="h-fit rounded-2xl border border-cream-300 bg-white p-3 shadow-soft lg:sticky lg:top-32">
          <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-ink-light">Tài khoản của tôi</p>
          <nav className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-cream-100"
              >
                <l.icon className="h-4 w-4 text-brand-500" />
                {l.label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

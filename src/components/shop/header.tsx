"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User,
  X,
  ChevronDown,
} from "lucide-react";
import { useCart } from "@/components/cart-provider";
import { CartSheet } from "@/components/shop/cart-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StoreSettings } from "@/lib/settings";

export interface NavCategory {
  id: string;
  name: string;
  slug: string;
  children?: { id: string; name: string; slug: string }[];
}

interface SuggestItem {
  id: string;
  name: string;
  slug: string;
  price: number | string;
  originalPrice: number | string;
  image: string | null;
  category: string;
}

const NAV_LINKS = [
  { href: "/san-pham", label: "Tất cả sản phẩm" },
  { href: "/khuyen-mai", label: "Khuyến mãi" },
  { href: "/ban-chay", label: "Bán chạy" },
  { href: "/moi", label: "Mới về" },
  { href: "/gioi-thieu", label: "Giới thiệu" },
  { href: "/lien-he", label: "Liên hệ" },
];

export function ShopHeader({
  store,
  categories,
}: {
  store: StoreSettings;
  categories: NavCategory[];
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const { summary, setOpen } = useCart();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestItem[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isStaff = useMemo(() => {
    const role = session?.user?.role;
    return role && role !== "CUSTOMER";
  }, [session]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setShowSuggest(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function onQueryChange(value: string) {
    setQuery(value);
    setShowSuggest(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    const q = value.trim();
    if (q.length < 1) {
      setSuggestions([]);
      return;
    }
    timerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        setSuggestions(json.items || []);
      } catch {
        setSuggestions([]);
      }
    }, 220);
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setShowSuggest(false);
    setMobileOpen(false);
    router.push(`/tim-kiem?q=${encodeURIComponent(q)}`);
  }

  const cartCount = summary.totalQty;

  return (
    <>
      {/* Thanh thông báo */}
      {store.announcement && (
        <div className="bg-brand-500 px-4 py-1.5 text-center text-[12px] font-medium text-white sm:text-xs">
          {store.announcement}
        </div>
      )}

      <header
        className={cn(
          "sticky top-0 z-40 border-b border-cream-200/80 bg-cream-50/90 backdrop-blur-md transition-shadow",
          scrolled && "shadow-soft"
        )}
      >
        <div className="container-page flex h-16 items-center gap-3">
          {/* Mobile menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Mở menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col overflow-y-auto p-0">
              <SheetHeader>
                <SheetTitle className="font-display text-xl">{store.name}</SheetTitle>
              </SheetHeader>
              <div className="space-y-4 p-5">
                <form onSubmit={submitSearch} className="relative">
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm bút, sổ tay, bookmark..."
                    className="pr-10"
                  />
                  <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted" aria-label="Tìm kiếm">
                    <Search className="h-4 w-4" />
                  </button>
                </form>
                <nav className="space-y-1">
                  <Link href="/" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-cream-100">
                    Trang chủ
                  </Link>
                  {NAV_LINKS.map((l) => (
                    <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-cream-100">
                      {l.label}
                    </Link>
                  ))}
                  <Link href="/tra-cuu-don-hang" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-brand-700 hover:bg-cream-100">
                    Tra cứu đơn hàng
                  </Link>
                </nav>
                <div>
                  <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">Danh mục</p>
                  <div className="space-y-1">
                    {categories.map((c) => (
                      <Link
                        key={c.id}
                        href={`/danh-muc/${c.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="block rounded-lg px-3 py-2 text-sm hover:bg-cream-100"
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="space-y-1 border-t border-cream-200 pt-3">
                  {session?.user ? (
                    <>
                      <Link href="/tai-khoan" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-cream-100">
                        Tài khoản của tôi
                      </Link>
                      <Link href="/tai-khoan/lich-su-mua-hang" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-cream-100">
                        Lịch sử mua hàng
                      </Link>
                      {isStaff && (
                        <Link href="/admin" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-brand-700 hover:bg-cream-100">
                          Trang quản trị
                        </Link>
                      )}
                      <button
                        onClick={() => {
                          setMobileOpen(false);
                          signOut({ callbackUrl: "/" });
                        }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                      >
                        Đăng xuất
                      </button>
                    </>
                  ) : (
                    <>
                      <Link href="/dang-nhap" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-cream-100">
                        Đăng nhập
                      </Link>
                      <Link href="/dang-ky" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-cream-100">
                        Đăng ký thành viên
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Logo */}
          <Link href="/" className="flex shrink-0 items-center gap-2 transition-transform duration-200 ease-soft active:scale-[0.98]">
            {store.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.logo} alt={store.name} className="h-9 w-auto object-contain" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 font-display text-lg font-semibold text-white">
                N
              </span>
            )}
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="font-display text-lg font-semibold tracking-tight text-ink">{store.name}</span>
              <span className="text-[10px] uppercase tracking-[0.18em] text-ink-light">Stationery</span>
            </span>
          </Link>

          {/* Search desktop */}
          <div ref={boxRef} className="relative mx-auto hidden w-full max-w-md md:block">
            <form onSubmit={submitSearch}>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
                <Input
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  onFocus={() => setShowSuggest(true)}
                  placeholder="Tìm bút gel, sổ tay A5, bookmark..."
                  className="h-10 rounded-full border-cream-300 bg-white pl-10 pr-4"
                  aria-label="Tìm kiếm sản phẩm"
                />
              </div>
            </form>
            {showSuggest && (query.trim().length > 0) && (
              <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-card">
                {suggestions.length === 0 ? (
                  <p className="px-4 py-4 text-sm text-ink-muted">Không tìm thấy sản phẩm phù hợp. Nhấn Enter để tìm toàn bộ.</p>
                ) : (
                  <ul>
                    {suggestions.map((s) => (
                      <li key={s.id}>
                        <Link
                          href={`/san-pham/${s.slug}`}
                          onClick={() => {
                            setShowSuggest(false);
                            setQuery("");
                          }}
                          className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-cream-50"
                        >
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-cream-100">
                            {s.image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={s.image} alt={s.name} className="h-full w-full object-cover" loading="lazy" />
                            ) : (
                              <Package className="h-5 w-5 text-brand-300" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-1 text-sm font-medium">{s.name}</span>
                            <span className="text-xs text-ink-muted">{s.category}</span>
                          </span>
                          <span className="shrink-0 text-sm font-semibold text-brand-700">{formatVND(s.price)}</span>
                        </Link>
                      </li>
                    ))}
                    <li className="border-t border-cream-200">
                      <button
                        onClick={() => {
                          setShowSuggest(false);
                          router.push(`/tim-kiem?q=${encodeURIComponent(query.trim())}`);
                        }}
                        className="flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-brand-700 hover:bg-cream-50"
                      >
                        Xem tất cả kết quả cho “{query.trim()}”
                      </button>
                    </li>
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/tai-khoan/yeu-thich"
              className="hidden h-10 w-10 items-center justify-center rounded-full text-ink transition-[background-color,transform] duration-200 ease-soft hover:bg-cream-200 active:scale-95 sm:flex"
              aria-label="Sản phẩm yêu thích"
            >
              <Heart className="h-5 w-5" />
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-[background-color,transform] duration-200 ease-soft hover:bg-cream-200 active:scale-95"
                  aria-label="Tài khoản"
                >
                  <User className="h-5 w-5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {session?.user ? (
                  <>
                    <DropdownMenuLabel>
                      <span className="block truncate text-sm font-semibold text-ink">{session.user.name}</span>
                      <span className="block truncate text-xs font-normal text-ink-muted">{session.user.email}</span>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/tai-khoan"><User /> Tài khoản của tôi</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/tai-khoan/lich-su-mua-hang"><Package /> Lịch sử mua hàng</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/tai-khoan/yeu-thich"><Heart /> Sản phẩm yêu thích</Link>
                    </DropdownMenuItem>
                    {isStaff && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                          <Link href="/admin" className="font-medium text-brand-700"><LayoutDashboard /> Trang quản trị</Link>
                        </DropdownMenuItem>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => signOut({ callbackUrl: "/" })} className="text-red-600 focus:bg-red-50">
                      <LogOut /> Đăng xuất
                    </DropdownMenuItem>
                  </>
                ) : (
                  <>
                    <DropdownMenuLabel>Chào mừng bạn đến NEA</DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link href="/dang-nhap"><User /> Đăng nhập</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/dang-ky"><User /> Đăng ký thành viên</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/tra-cuu-don-hang"><Package /> Tra cứu đơn hàng</Link>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              onClick={() => setOpen(true)}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink transition-[background-color,transform] duration-200 ease-soft hover:bg-cream-200 active:scale-95"
              aria-label={`Giỏ hàng (${cartCount} sản phẩm)`}
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Nav desktop */}
        <nav className="hidden border-t border-cream-200/70 lg:block" aria-label="Danh mục chính">
          <div className="container-page flex h-11 items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-brand-800 transition-colors duration-200 ease-soft hover:bg-cream-200">
                  Danh mục <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                {categories.map((c) => (
                  <DropdownMenuItem key={c.id} asChild>
                    <Link href={`/danh-muc/${c.slug}`}>{c.name}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-ink transition-colors duration-200 ease-soft hover:bg-cream-200"
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/tra-cuu-don-hang"
              className="ml-auto rounded-full px-3.5 py-1.5 text-sm font-medium text-brand-700 transition-colors duration-200 ease-soft hover:bg-cream-200"
            >
              Tra cứu đơn hàng
            </Link>
          </div>
        </nav>
      </header>

      <CartSheet />
    </>
  );
}

/* Tìm kiếm trên mobile (hiển thị ngay dưới header ở trang chủ/danh sách) */
export function MobileSearchBar() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push(`/tim-kiem?q=${encodeURIComponent(q.trim())}`);
      }}
      className="relative md:hidden"
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tìm sản phẩm..."
        className="h-10 rounded-full border-cream-300 bg-white pl-10 pr-10"
        aria-label="Tìm kiếm sản phẩm"
      />
      {q && (
        <button
          type="button"
          onClick={() => setQ("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-light"
          aria-label="Xóa từ khóa"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </form>
  );
}

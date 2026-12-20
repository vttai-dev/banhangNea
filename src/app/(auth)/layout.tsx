import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-cream-100 via-cream-50 to-blush-50">
      <header className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 font-display text-lg font-semibold text-white">N</span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-lg font-semibold text-ink">NEA Stationery</span>
            <span className="text-[10px] uppercase tracking-[0.18em] text-ink-light">Stationery</span>
          </span>
        </Link>
      </header>
      <main className="container-page flex flex-1 items-center justify-center py-8">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <footer className="container-page py-6 text-center text-xs text-ink-light">
        <Link href="/chinh-sach/chinh-sach-bao-mat" className="hover:text-brand-700">Chính sách bảo mật</Link>
        <span className="mx-2">·</span>
        <Link href="/chinh-sach/chinh-sach-doi-tra" className="hover:text-brand-700">Chính sách đổi trả</Link>
        <span className="mx-2">·</span>
        <Link href="/lien-he" className="hover:text-brand-700">Liên hệ</Link>
      </footer>
    </div>
  );
}

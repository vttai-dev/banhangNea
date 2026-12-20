import Link from "next/link";
import { Home, PackageSearch, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream-50 px-6 text-center">
      <p className="font-display text-7xl font-semibold text-brand-300">404</p>
      <h1 className="mt-3 font-display text-2xl font-semibold text-ink">Không tìm thấy trang bạn cần</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        Có thể sản phẩm đã ngừng kinh doanh hoặc đường dẫn không còn tồn tại. Hãy thử tìm kiếm hoặc quay về trang chủ nhé.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/" className="btn-brand"><Home className="mr-1.5 h-4 w-4" /> Về trang chủ</Link>
        <Link href="/san-pham" className="btn-soft"><PackageSearch className="mr-1.5 h-4 w-4" /> Xem sản phẩm</Link>
        <Link href="/tim-kiem" className="btn-soft"><Search className="mr-1.5 h-4 w-4" /> Tìm kiếm</Link>
      </div>
    </div>
  );
}

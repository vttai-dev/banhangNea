import Link from "next/link";
import { Facebook, Instagram, Mail, MapPin, Phone, Send } from "lucide-react";
import type { StoreSettings } from "@/lib/settings";

export function ShopFooter({ store }: { store: StoreSettings }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 border-t border-cream-300 bg-cream-100">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 font-display text-lg font-semibold text-white">
              N
            </span>
            <span className="font-display text-lg font-semibold text-ink">{store.name}</span>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">{store.footerText}</p>
          <div className="flex gap-2 pt-1">
            {store.facebook && (
              <a href={store.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm transition hover:bg-brand-500 hover:text-white">
                <Facebook className="h-4 w-4" />
              </a>
            )}
            {store.tiktok && (
              <a href={store.tiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm transition hover:bg-brand-500 hover:text-white">
                <Send className="h-4 w-4" />
              </a>
            )}
            {store.shopee && (
              <a href={store.shopee} target="_blank" rel="noopener noreferrer" aria-label="Shopee" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm transition hover:bg-brand-500 hover:text-white">
                <Instagram className="h-4 w-4" />
              </a>
            )}
            {store.zalo && (
              <a href={store.zalo} target="_blank" rel="noopener noreferrer" aria-label="Zalo" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm transition hover:bg-brand-500 hover:text-white">
                <Phone className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink">Chính sách</h3>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li><Link href="/chinh-sach/chinh-sach-bao-mat" className="transition-colors duration-200 hover:text-brand-700">Chính sách bảo mật</Link></li>
            <li><Link href="/chinh-sach/chinh-sach-doi-tra" className="transition-colors duration-200 hover:text-brand-700">Chính sách đổi trả</Link></li>
            <li><Link href="/chinh-sach/chinh-sach-van-chuyen" className="transition-colors duration-200 hover:text-brand-700">Chính sách vận chuyển</Link></li>
            <li><Link href="/chinh-sach/chinh-sach-thanh-toan" className="transition-colors duration-200 hover:text-brand-700">Chính sách thanh toán</Link></li>
            <li><Link href="/tra-cuu-don-hang" className="transition-colors duration-200 hover:text-brand-700">Tra cứu đơn hàng</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink">Khám phá</h3>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li><Link href="/san-pham" className="transition-colors duration-200 hover:text-brand-700">Tất cả sản phẩm</Link></li>
            <li><Link href="/khuyen-mai" className="transition-colors duration-200 hover:text-brand-700">Sản phẩm khuyến mãi</Link></li>
            <li><Link href="/ban-chay" className="transition-colors duration-200 hover:text-brand-700">Sản phẩm bán chạy</Link></li>
            <li><Link href="/moi" className="transition-colors duration-200 hover:text-brand-700">Sản phẩm mới</Link></li>
            <li><Link href="/gioi-thieu" className="transition-colors duration-200 hover:text-brand-700">Giới thiệu</Link></li>
            <li><Link href="/lien-he" className="transition-colors duration-200 hover:text-brand-700">Liên hệ</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink">Liên hệ</h3>
          <ul className="space-y-2.5 text-sm text-ink-muted">
            {store.hotline && (
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                <a href={`tel:${store.hotline.replace(/\s+/g, "")}`} className="transition-colors duration-200 hover:text-brand-700">{store.hotline}</a>
              </li>
            )}
            {store.email && (
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                <a href={`mailto:${store.email}`} className="transition-colors duration-200 hover:text-brand-700">{store.email}</a>
              </li>
            )}
            {store.address && (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                <span>{store.address}</span>
              </li>
            )}
            {store.workingHours && <li className="text-xs text-ink-light">{store.workingHours}</li>}
          </ul>
        </div>
      </div>

      <div className="border-t border-cream-300 py-4">
        <div className="container-page flex flex-col items-center justify-between gap-2 text-center text-xs text-ink-light sm:flex-row sm:text-left">
          <p>© {year} {store.name}. Bảo lưu mọi quyền.</p>
          <p>Thanh toán COD · VietQR · payOS · VNPay · MoMo · ZaloPay</p>
        </div>
      </div>
    </footer>
  );
}

import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getStoreSettings } from "@/lib/settings";
import { Breadcrumb } from "@/components/shop/breadcrumb";
import { ContactForm } from "@/components/shop/contact-form";

export const metadata: Metadata = {
  title: "Liên hệ",
  description: "Liên hệ NEA Stationery qua hotline, email, Zalo hoặc fanpage Facebook/TikTok để được hỗ trợ nhanh nhất.",
  alternates: { canonical: "/lien-he" },
};

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const store = await getStoreSettings();

  const channels = [
    store.hotline && {
      icon: Phone,
      label: "Hotline",
      value: store.hotline,
      href: `tel:${store.hotline.replace(/\s+/g, "")}`,
      note: store.workingHours,
    },
    store.email && {
      icon: Mail,
      label: "Email",
      value: store.email,
      href: `mailto:${store.email}`,
      note: "Phản hồi trong 24 giờ làm việc",
    },
    store.zalo && {
      icon: MessageCircle,
      label: "Zalo",
      value: "Nhắn tin Zalo",
      href: store.zalo,
      note: "Hỗ trợ đơn hàng nhanh chóng",
    },
  ].filter(Boolean) as { icon: React.ElementType; label: string; value: string; href: string; note?: string }[];

  return (
    <div className="container-page py-6 sm:py-8">
      <Breadcrumb items={[{ label: "Liên hệ" }]} />
      <h1 className="section-title">Liên hệ với NEA</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-muted">
        Có câu hỏi về sản phẩm hoặc đơn hàng? Chúng tôi luôn sẵn sàng lắng nghe và hỗ trợ bạn.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="rounded-2xl border border-cream-300 bg-white p-5 sm:p-7">
          <h2 className="mb-4 font-display text-lg font-semibold text-ink">Gửi lời nhắn cho chúng tôi</h2>
          <ContactForm email={store.email} storeName={store.name} />
        </section>

        <div className="space-y-4">
          {channels.map((c) => (
            <a
              key={c.label}
              href={c.href}
              target={c.href.startsWith("http") ? "_blank" : undefined}
              rel={c.href.startsWith("http") ? "noopener noreferrer" : undefined}
              className="flex items-start gap-3 rounded-2xl border border-cream-300 bg-white p-4 shadow-soft transition hover:border-brand-300 hover:shadow-card"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream-100 text-brand-600">
                <c.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-ink-light">{c.label}</p>
                <p className="font-medium text-ink">{c.value}</p>
                {c.note && <p className="text-xs text-ink-muted">{c.note}</p>}
              </div>
            </a>
          ))}

          <div className="rounded-2xl border border-cream-300 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream-100 text-brand-600">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-ink-light">Địa chỉ cửa hàng</p>
                <p className="text-sm font-medium text-ink">{store.address}</p>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-3 border-t border-cream-200 pt-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream-100 text-brand-600">
                <Clock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-ink-light">Giờ làm việc</p>
                <p className="text-sm font-medium text-ink">{store.workingHours || "Thứ 2 – Thứ 7: 8:30 – 20:00"}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-cream-100 p-4 text-xs leading-relaxed text-ink-muted">
            <p className="font-semibold text-ink">Mẹo tra cứu nhanh</p>
            <p className="mt-1">
              Nếu đang hỏi về một đơn hàng, bạn có thể tự kiểm tra trạng thái tại trang{" "}
              <a href="/tra-cuu-don-hang" className="font-medium text-brand-700 underline">Tra cứu đơn hàng</a>{" "}
              bằng mã đơn và số điện thoại đặt hàng.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

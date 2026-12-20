import type { Metadata } from "next";
import Link from "next/link";
import { Heart, Leaf, PackageCheck, Sparkles } from "lucide-react";
import { getStoreSettings } from "@/lib/settings";
import { getPublicStats } from "@/lib/catalog";
import { Breadcrumb } from "@/components/shop/breadcrumb";

export const metadata: Metadata = {
  title: "Giới thiệu về NEA Stationery",
  description: "Câu chuyện thương hiệu NEA Stationery – văn phòng phẩm tối giản, tinh tế theo phong cách Hàn Quốc cho học sinh, sinh viên và dân công sở.",
  alternates: { canonical: "/gioi-thieu" },
};

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [store, stats] = await Promise.all([getStoreSettings(), getPublicStats()]);

  return (
    <div className="container-page py-6 sm:py-8">
      <Breadcrumb items={[{ label: "Giới thiệu" }]} />

      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-cream-200 via-cream-100 to-blush-100 p-6 sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-brand-700">
          <Sparkles className="h-3.5 w-3.5" /> Về chúng tôi
        </span>
        <h1 className="mt-2 max-w-2xl font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
          {store.name}
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">{store.tagline}</p>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-cream-300 bg-white p-5 sm:p-7">
            <h2 className="font-display text-xl font-semibold text-ink">Câu chuyện của NEA</h2>
            <div className="prose-policy mt-3 max-w-none text-sm">
              {store.aboutContent.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: Leaf, title: "Tối giản & dịu nhẹ", desc: "Bảng màu kem sữa, be, pastel Morandi – phù hợp mọi góc học tập, bàn làm việc." },
              { icon: PackageCheck, title: "Chọn lọc kỹ", desc: "Mỗi sản phẩm đều được kiểm tra chất lượng trước khi lên kệ và trước khi giao." },
              { icon: Heart, title: "Tận tâm", desc: "Đóng gói cẩn thận, hỗ trợ đổi trả 7 ngày và luôn lắng nghe phản hồi của bạn." },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-cream-300 bg-white p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-100 text-brand-600">
                  <item.icon className="h-4 w-4" />
                </span>
                <h3 className="mt-2.5 text-sm font-semibold text-ink">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <aside className="h-fit space-y-4">
          <div className="rounded-2xl border border-cream-300 bg-white p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">NEA trong con số</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-cream-50 p-3">
                <p className="font-display text-2xl font-semibold text-brand-700">{stats.products}+</p>
                <p className="text-[11px] text-ink-muted">Sản phẩm</p>
              </div>
              <div className="rounded-xl bg-cream-50 p-3">
                <p className="font-display text-2xl font-semibold text-brand-700">{stats.orders}+</p>
                <p className="text-[11px] text-ink-muted">Đơn hàng</p>
              </div>
              <div className="rounded-xl bg-cream-50 p-3">
                <p className="font-display text-2xl font-semibold text-brand-700">{stats.customers}+</p>
                <p className="text-[11px] text-ink-muted">Khách hàng</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-ink-light">Số liệu được cập nhật trực tiếp từ cơ sở dữ liệu cửa hàng.</p>
          </div>

          <div className="rounded-2xl border border-cream-300 bg-white p-5 text-sm">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Liên hệ</h3>
            <p className="mt-2 text-ink-muted">Hotline: <a href={`tel:${store.hotline.replace(/\s+/g, "")}`} className="font-medium text-brand-700">{store.hotline}</a></p>
            <p className="mt-1 text-ink-muted">Email: <a href={`mailto:${store.email}`} className="font-medium text-brand-700">{store.email}</a></p>
            <p className="mt-1 text-ink-muted">{store.address}</p>
            <Link href="/lien-he" className="mt-3 inline-block font-medium text-brand-700 hover:underline">Xem trang liên hệ →</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

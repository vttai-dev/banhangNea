import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageContent, DEFAULT_PAGES } from "@/lib/settings";
import { Breadcrumb } from "@/components/shop/breadcrumb";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPageContent(slug);
  if (!page || !page.content) return { title: "Không tìm thấy trang" };
  return {
    title: page.title,
    description: page.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160),
    alternates: { canonical: `/chinh-sach/${slug}` },
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await getPageContent(slug);
  if (!page || !page.content) notFound();

  const updatedAt = page.updatedAt;

  return (
    <div className="container-page py-6 sm:py-8">
      <Breadcrumb items={[{ label: "Chính sách" }, { label: page.title }]} />
      <article className="mx-auto max-w-3xl rounded-2xl border border-cream-300 bg-white p-5 sm:p-8">
        <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{page.title}</h1>
        <p className="mt-1 text-xs text-ink-light">Cập nhật lần cuối: {updatedAt ? formatDate(updatedAt) : "Theo chính sách hiện hành"}</p>
        <div
          className="prose-policy mt-5 text-sm"
          dangerouslySetInnerHTML={{ __html: sanitizePolicyHtml(page.content) }}
        />
      </article>
    </div>
  );
}

/** Làm sạch HTML chính sách nhập từ admin */
function sanitizePolicyHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

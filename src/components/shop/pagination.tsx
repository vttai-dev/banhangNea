import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  pages,
  basePath,
  params,
}: {
  page: number;
  pages: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;

  function hrefFor(p: number) {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && k !== "page") sp.set(k, v);
    });
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const nums: (number | "…")[] = [];
  if (pages <= 7) {
    for (let i = 1; i <= pages; i++) nums.push(i);
  } else {
    nums.push(1);
    if (page > 3) nums.push("…");
    for (let i = Math.max(2, page - 1); i <= Math.min(pages - 1, page + 1); i++) nums.push(i);
    if (page < pages - 2) nums.push("…");
    nums.push(pages);
  }

  return (
    <nav aria-label="Phân trang" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-cream-300 bg-white text-ink transition hover:bg-cream-100" aria-label="Trang trước">
          <ChevronLeft className="h-4 w-4" />
        </Link>
      ) : (
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-cream-200 text-ink-light opacity-50">
          <ChevronLeft className="h-4 w-4" />
        </span>
      )}

      {nums.map((n, i) =>
        n === "…" ? (
          <span key={`e${i}`} className="px-1.5 text-ink-light">…</span>
        ) : (
          <Link
            key={n}
            href={hrefFor(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn(
              "flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-sm font-medium transition",
              n === page
                ? "bg-brand-500 text-white shadow-sm"
                : "border border-cream-300 bg-white text-ink hover:bg-cream-100"
            )}
          >
            {n}
          </Link>
        )
      )}

      {page < pages ? (
        <Link href={hrefFor(page + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-cream-300 bg-white text-ink transition hover:bg-cream-100" aria-label="Trang sau">
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-cream-200 text-ink-light opacity-50">
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  );
}

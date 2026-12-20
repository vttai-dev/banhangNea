"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  linkUrl: string | null;
}

export function BannerCarousel({ banners }: { banners: BannerItem[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (banners.length <= 1 || paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % banners.length), 5500);
    return () => clearInterval(t);
  }, [banners.length, paused]);

  if (banners.length === 0) return null;

  return (
    <div
      className="relative overflow-hidden rounded-3xl bg-cream-200"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div className="relative aspect-[16/9] w-full sm:aspect-[21/9]">
        {banners.map((b, i) => {
          const content = (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={b.imageUrl}
                alt={b.title}
                loading={i === 0 ? "eager" : "lazy"}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-ink/45 via-ink/10 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-center gap-1.5 p-6 sm:gap-2 sm:p-12 lg:p-16">
                <span className="w-fit rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-700 sm:text-[11px]">
                  NEA Stationery
                </span>
                <h2 className="max-w-md font-display text-xl font-semibold leading-tight text-white drop-shadow-sm sm:text-4xl">
                  {b.title}
                </h2>
                {b.subtitle && (
                  <p className="max-w-sm text-xs leading-relaxed text-white/90 sm:text-sm">{b.subtitle}</p>
                )}
                <span className="mt-1.5 inline-flex w-fit items-center rounded-full bg-white px-4 py-1.5 text-xs font-medium text-brand-800 shadow-sm sm:mt-2 sm:px-5 sm:py-2 sm:text-sm">
                  Mua ngay →
                </span>
              </div>
            </>
          );
          return (
            <div
              key={b.id}
              className={cn(
                "absolute inset-0 transition-opacity duration-700",
                i === index ? "opacity-100" : "pointer-events-none opacity-0"
              )}
              aria-hidden={i !== index}
            >
              {b.linkUrl ? (
                <Link href={b.linkUrl} className="block h-full w-full">
                  {content}
                </Link>
              ) : (
                <div className="h-full w-full">{content}</div>
              )}
            </div>
          );
        })}
      </div>

      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + banners.length) % banners.length)}
            className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm transition hover:bg-white sm:h-9 sm:w-9"
            aria-label="Banner trước"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % banners.length)}
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm transition hover:bg-white sm:h-9 sm:w-9"
            aria-label="Banner tiếp theo"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Chuyển tới banner ${i + 1}`}
                onClick={() => setIndex(i)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === index ? "w-5 bg-white" : "w-1.5 bg-white/60"
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

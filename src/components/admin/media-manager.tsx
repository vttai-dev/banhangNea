"use client";

import { useRef, useState } from "react";
import { Star, Trash2, Upload, GripVertical, Film, Loader2, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface ManagedImage {
  id?: string;
  url: string;
  thumbUrl?: string;
  smUrl?: string;
  mdUrl?: string;
  lgUrl?: string;
  alt?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  lqip?: string;
  sortOrder?: number;
  isPrimary?: boolean;
  variantId?: string | null;
}

export interface ManagedVideo {
  url: string;
  thumbnailUrl?: string | null;
  title?: string;
  sizeBytes?: number;
  sortOrder?: number;
}

export interface VariantOption {
  id?: string;
  name: string;
}

interface MediaManagerProps {
  images: ManagedImage[];
  videos: ManagedVideo[];
  onChangeImages: (images: ManagedImage[]) => void;
  onChangeVideos: (videos: ManagedVideo[]) => void;
  variants?: VariantOption[];
  maxImages?: number;
}

export function MediaManager({
  images,
  videos,
  onChangeImages,
  onChangeVideos,
  variants = [],
  maxImages = 10,
}: MediaManagerProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  async function uploadFiles(files: FileList | File[], kind: "product" | "video") {
    const list = Array.from(files);
    if (!list.length) return;
    const form = new FormData();
    form.append("kind", kind);
    list.forEach((f) => form.append("files", f));

    const isVideo = kind === "video";
    isVideo ? setUploadingVideo(true) : setUploadingImages(true);
    try {
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Upload thất bại");
        return;
      }
      if (json.errors?.length) {
        json.errors.forEach((e: { filename: string; message: string }) =>
          toast.error(`${e.filename}: ${e.message}`)
        );
      }
      const items = (json.items || []) as Record<string, unknown>[];

      if (isVideo) {
        const newVideos: ManagedVideo[] = items
          .filter((i) => i.kind === "video")
          .map((i, idx) => ({
            url: String(i.url),
            thumbnailUrl: (i.thumbnailUrl as string) ?? null,
            title: "",
            sizeBytes: Number(i.sizeBytes || 0),
            sortOrder: videos.length + idx,
          }));
        if (newVideos.length) {
          onChangeVideos([...videos, ...newVideos].slice(0, 1));
          toast.success("Đã upload video giới thiệu");
        }
      } else {
        const remaining = Math.max(0, maxImages - images.length);
        if (items.length > remaining) toast.warning(`Chỉ giữ ${remaining} ảnh để đủ giới hạn ${maxImages} ảnh/sản phẩm`);
        const newImages: ManagedImage[] = items
          .filter((i) => i.kind === "image")
          .slice(0, remaining)
          .map((i, idx) => ({
            url: String(i.url),
            thumbUrl: i.thumbUrl as string,
            smUrl: i.smUrl as string,
            mdUrl: i.mdUrl as string,
            lgUrl: i.lgUrl as string,
            width: Number(i.width || 0),
            height: Number(i.height || 0),
            sizeBytes: Number(i.sizeBytes || 0),
            lqip: (i.lqip as string) || "",
            alt: "",
            sortOrder: images.length + idx,
            isPrimary: images.length === 0 && idx === 0,
            variantId: null,
          }));
        if (newImages.length) {
          onChangeImages([...images, ...newImages].map((img, i) => ({ ...img, sortOrder: i })));
          toast.success(`Đã upload ${newImages.length} ảnh (đã tối ưu WebP)`);
        }
      }
    } catch {
      toast.error("Không kết nối được máy chủ upload");
    } finally {
      isVideo ? setUploadingVideo(false) : setUploadingImages(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  }

  function setPrimary(index: number) {
    onChangeImages(images.map((img, i) => ({ ...img, isPrimary: i === index })));
  }

  function removeImage(index: number) {
    const next = images.filter((_, i) => i !== index).map((img, i) => ({ ...img, sortOrder: i }));
    if (next.length && !next.some((i) => i.isPrimary)) next[0].isPrimary = true;
    onChangeImages(next);
  }

  function assignVariant(index: number, variantId: string) {
    onChangeImages(
      images.map((img, i) => (i === index ? { ...img, variantId: variantId === "__none__" ? null : variantId } : img))
    );
  }

  function handleDrop(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) return;
    const next = [...images];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, moved);
    onChangeImages(next.map((img, i) => ({ ...img, sortOrder: i })));
    setDragIndex(null);
  }

  function moveBy(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeImages(next.map((img, i) => ({ ...img, sortOrder: i })));
  }

  const savedVariants = variants.filter((v) => v.id);

  return (
    <div className="space-y-4">
      {/* ── Bộ sưu tập hình ảnh ── */}
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-ink">
              Hình ảnh sản phẩm{" "}
              <span className="font-normal text-ink-muted">
                ({images.length}/{maxImages}) – JPEG, PNG, WebP; tự động chuyển WebP &lt; 2MB
              </span>
            </p>
            <p className="text-xs text-ink-muted">Kéo thả để sắp xếp · Ngôi sao = ảnh đại diện · Chọn phân loại để gán ảnh riêng</p>
          </div>
          <div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && uploadFiles(e.target.files, "product")}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingImages || images.length >= maxImages}
              onClick={() => imageInputRef.current?.click()}
            >
              {uploadingImages ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-1.5 h-4 w-4" />}
              {uploadingImages ? "Đang tối ưu..." : "Thêm ảnh"}
            </Button>
          </div>
        </div>

        {images.length === 0 ? (
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-stone-200 bg-cream-50 text-sm text-ink-muted transition hover:border-brand-300 hover:bg-cream-100"
          >
            <Upload className="h-6 w-6 text-brand-400" />
            Kéo thả hoặc bấm để chọn nhiều ảnh cùng lúc (tối đa {maxImages} ảnh)
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {images.map((img, index) => (
              <div
                key={`${img.url}-${index}`}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(index)}
                onDragEnd={() => setDragIndex(null)}
                className={cn(
                  "group relative overflow-hidden rounded-lg border bg-cream-50",
                  img.isPrimary ? "border-brand-500 ring-2 ring-brand-200" : "border-stone-200",
                  dragIndex === index && "opacity-50"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.thumbUrl || img.url}
                  alt={img.alt || `Ảnh ${index + 1}`}
                  className="aspect-square w-full object-cover"
                  loading="lazy"
                  draggable={false}
                />
                <div className="absolute left-1 top-1 flex items-center gap-1">
                  <span className="flex h-6 w-6 cursor-grab items-center justify-center rounded bg-white/85 text-ink-muted shadow-sm">
                    <GripVertical className="h-3.5 w-3.5" />
                  </span>
                  {img.isPrimary && (
                    <span className="rounded bg-brand-600 px-1.5 py-0.5 text-[10px] font-medium text-white">Đại diện</span>
                  )}
                </div>
                <div className="absolute right-1 top-1 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    title="Chọn làm ảnh đại diện"
                    onClick={() => setPrimary(index)}
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded bg-white/90 shadow-sm transition hover:bg-white",
                      img.isPrimary ? "text-amber-500" : "text-ink-muted"
                    )}
                  >
                    <Star className={cn("h-3.5 w-3.5", img.isPrimary && "fill-amber-400")} />
                  </button>
                  <button
                    type="button"
                    title="Xóa ảnh"
                    onClick={() => removeImage(index)}
                    className="flex h-6 w-6 items-center justify-center rounded bg-white/90 text-red-500 shadow-sm transition hover:bg-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-1.5 p-1.5">
                  {savedVariants.length > 0 && (
                    <Select
                      value={img.variantId || "__none__"}
                      onValueChange={(v) => assignVariant(index, v)}
                    >
                      <SelectTrigger className="h-7 px-2 text-[11px]">
                        <SelectValue placeholder="Phân loại" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Ảnh chung</SelectItem>
                        {savedVariants.map((v) => (
                          <SelectItem key={v.id} value={v.id!}>
                            {v.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <div className="flex items-center justify-between text-[10px] text-ink-muted">
                    <span>{img.sizeBytes ? `${(img.sizeBytes / 1024).toFixed(0)} KB` : img.url.split("/").pop()}</span>
                    <span className="flex gap-1">
                      <button type="button" onClick={() => moveBy(index, -1)} className="rounded px-1 hover:bg-stone-100" title="Lên">
                        ↑
                      </button>
                      <button type="button" onClick={() => moveBy(index, 1)} className="rounded px-1 hover:bg-stone-100" title="Xuống">
                        ↓
                      </button>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Video giới thiệu (1 video / sản phẩm) ── */}
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-ink">
              Video giới thiệu <span className="font-normal text-ink-muted">({videos.length}/1) – MP4 hoặc WebM, tối đa 30MB (cấu hình ở Cài đặt)</span>
            </p>
            <p className="text-xs text-ink-muted">Video chỉ tải khi khách bấm xem (preload=none), không tự động tải khi mở trang.</p>
          </div>
          <div>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm"
              className="hidden"
              onChange={(e) => e.target.files && uploadFiles(e.target.files, "video")}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingVideo || videos.length >= 1}
              onClick={() => videoInputRef.current?.click()}
            >
              {uploadingVideo ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Film className="mr-1.5 h-4 w-4" />}
              {uploadingVideo ? "Đang xử lý video..." : "Thêm video"}
            </Button>
          </div>
        </div>

        {videos.length === 0 ? (
          <p className="rounded-lg border border-dashed border-stone-200 bg-cream-50 px-4 py-4 text-center text-xs text-ink-muted">
            Chưa có video giới thiệu cho sản phẩm này.
          </p>
        ) : (
          <div className="flex flex-wrap gap-4">
            {videos.map((video, index) => (
              <div key={video.url} className="w-56 overflow-hidden rounded-lg border border-stone-200 bg-cream-50">
                <video
                  src={video.url}
                  poster={video.thumbnailUrl || undefined}
                  controls
                  preload="none"
                  className="aspect-video w-full bg-black object-contain"
                />
                <div className="flex items-center justify-between gap-2 p-2 text-xs">
                  <span className="truncate text-ink-muted">
                    {video.sizeBytes ? `${(video.sizeBytes / 1024 / 1024).toFixed(1)} MB` : "Video"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeVideos(videos.filter((_, i) => i !== index))}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

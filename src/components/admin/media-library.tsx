"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Film, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

interface MediaItem {
  url: string;
  name: string;
  folder: string;
  sizeBytes: number;
  modifiedAt: string;
  kind: string;
}

export function MediaLibrary() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [driver, setDriver] = useState("local");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<"image" | "video" | null>(null);
  const [kind, setKind] = useState<"image" | "video">("image");
  const [copied, setCopied] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/media", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setItems(json.items || []);
        setDriver(json.driver || "local");
        setNote(json.note || "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function upload(files: FileList) {
    if (!files.length) return;
    setUploading(kind);
    try {
      const form = new FormData();
      form.append("kind", kind === "video" ? "video" : "general");
      Array.from(files).forEach((f) => form.append("files", f));
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Upload thất bại");
        return;
      }
      if (json.errors?.length) json.errors.slice(0, 3).forEach((e: { filename: string; message: string }) => toast.warning(`${e.filename}: ${e.message}`));
      toast.success(json.message || "Đã upload");
      load();
    } finally {
      setUploading(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      toast.success("Đã copy URL");
      setTimeout(() => setCopied((c) => (c === url ? null : c)), 1800);
    } catch {
      toast.error("Không copy được, hãy copy thủ công");
    }
  }

  async function remove(item: MediaItem) {
    if (!confirm(`Xóa tệp "${item.name}"?`)) return;
    const res = await fetch(`/api/admin/media?url=${encodeURIComponent(item.url)}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error || "Không xóa được tệp");
    toast.success("Đã xóa tệp");
    load();
  }

  const filtered = items.filter((i) => (kind === "video" ? i.kind === "video" : i.kind === "image"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Thư viện Media</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            Ảnh JPEG/PNG/WebP tự động tối ưu WebP nhiều kích thước (&lt; 2MB) · Video MP4/WebM tối đa 30MB, tự tạo ảnh poster bằng FFmpeg.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp"}
            multiple={kind === "image"}
            className="hidden"
            onChange={(e) => e.target.files && upload(e.target.files)}
          />
          <Button size="sm" disabled={!!uploading} onClick={() => inputRef.current?.click()}>
            {uploading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : kind === "video" ? <Film className="mr-1 h-4 w-4" /> : <ImagePlus className="mr-1 h-4 w-4" />}
            {uploading ? "Đang xử lý..." : kind === "video" ? "Upload video" : "Upload ảnh"}
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={kind} onValueChange={(v) => setKind(v as "image" | "video")}>
            <TabsList>
              <TabsTrigger value="image"><ImagePlus className="mr-1 h-3.5 w-3.5" /> Hình ảnh</TabsTrigger>
              <TabsTrigger value="video"><Film className="mr-1 h-3.5 w-3.5" /> Video</TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-xs text-ink-muted">Driver: <b>{driver === "s3" ? "S3-compatible" : "Local Storage (public/uploads)"}</b> · {filtered.length} tệp</p>
        </div>
        {note && <p className="mt-2 text-xs text-amber-700">{note}</p>}
        {driver === "s3" && (
          <p className="mt-2 rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">
            Đang dùng S3-compatible Object Storage: tệp được lưu trên bucket, không liệt kê tại đây. Dán URL công khai tại ô ảnh/banner trong form sản phẩm hoặc giao diện.
          </p>
        )}
      </Card>

      {loading ? (
        <div className="flex h-40 items-center justify-center text-ink-muted"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <Upload className="h-7 w-7 text-brand-400" />
          <p className="mt-2 text-sm font-medium text-ink">Chưa có tệp nào</p>
          <p className="mt-1 max-w-sm text-xs text-ink-muted">Bấm nút Upload để thêm ảnh/video. Tệp được lưu ngoài Database, không dùng Base64.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {filtered.map((item) => (
            <Card key={item.url} className="group overflow-hidden">
              <div className="relative aspect-square bg-cream-100">
                {item.kind === "video" ? (
                  <video src={item.url} preload="metadata" muted className="h-full w-full bg-black object-contain" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt={item.name} loading="lazy" className="h-full w-full object-cover" />
                )}
                <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-medium text-brand-800">{item.folder}</span>
              </div>
              <div className="space-y-1.5 p-2.5">
                <p className="truncate text-[11px] font-medium text-ink" title={item.name}>{item.name}</p>
                <p className="text-[10px] text-ink-light">{(item.sizeBytes / 1024).toFixed(0)} KB</p>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="outline" className="h-7 flex-1 px-2 text-[11px]" onClick={() => copyUrl(item.url)}>
                    {copied === item.url ? <Check className="mr-1 h-3 w-3 text-sage-600" /> : <Copy className="mr-1 h-3 w-3" />} Copy URL
                  </Button>
                  <Button size="icon-sm" variant="ghost" className="h-7 w-7 text-red-600 hover:bg-red-50" onClick={() => remove(item)} title="Xóa tệp">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <p className={cn("text-[11px]", "text-ink-light")}>
        Gợi ý: dùng URL đã copy để dán vào ô ảnh đại diện danh mục, banner trang chủ, ảnh chương trình khuyến mãi. Hình ảnh sản phẩm nên upload trực tiếp trong form sản phẩm để tự tạo đủ các kích thước & gắn phân loại.
      </p>
    </div>
  );
}

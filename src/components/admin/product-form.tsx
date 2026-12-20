"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Save, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch, Checkbox } from "@/components/ui/controls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MediaManager, type ManagedImage, type ManagedVideo } from "@/components/admin/media-manager";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ProductFormProps {
  productId: string | null;
  canViewCost: boolean;
  canManageMedia: boolean;
}

interface VariantRow {
  key: string;
  id?: string;
  sku: string;
  name: string;
  color: string;
  size: string;
  pattern: string;
  price: string;
  originalPrice: string;
  salePrice: string;
  stock: string;
  isActive: boolean;
}

const STATUSES = [
  { value: "ACTIVE", label: "Đang kinh doanh" },
  { value: "DRAFT", label: "Bản nháp" },
  { value: "SCHEDULED", label: "Hẹn giờ đăng" },
  { value: "OUT_OF_STOCK", label: "Hết hàng" },
  { value: "DISCONTINUED", label: "Ngừng kinh doanh" },
];

function slugifyClient(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function numOrNull(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
}

function toLocalDatetime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ProductForm({ productId, canViewCost, canManageMedia }: ProductFormProps) {
  const router = useRouter();
  const isEdit = !!productId;

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);

  const [f, setF] = useState({
    name: "",
    slug: "",
    sku: "",
    categoryId: "",
    brandId: "none",
    status: "ACTIVE",
    isFeatured: false,
    publishedAt: "",
    shortDescription: "",
    description: "",
    price: "",
    originalPrice: "",
    salePrice: "",
    costPrice: "",
    weightGram: "200",
    lengthCm: "",
    widthCm: "",
    heightCm: "",
    seoTitle: "",
    seoDescription: "",
    tags: "",
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [variants, setVariants] = useState<VariantRow[]>([
    { key: "v-0", sku: "", name: "Mặc định", color: "", size: "", pattern: "", price: "", originalPrice: "", salePrice: "", stock: "0", isActive: true },
  ]);
  const [images, setImages] = useState<ManagedImage[]>([]);
  const [videos, setVideos] = useState<ManagedVideo[]>([]);
  const [relatedIds, setRelatedIds] = useState<string[]>([]);
  const [relatedMap, setRelatedMap] = useState<Record<string, { name: string; slug: string }>>({});
  const [relatedQuery, setRelatedQuery] = useState("");
  const [relatedResults, setRelatedResults] = useState<{ id: string; name: string; sku: string }[]>([]);
  const [searchingRelated, setSearchingRelated] = useState(false);

  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((prev) => ({ ...prev, [key]: value }));

  const load = useCallback(async () => {
    try {
      const [catRes, brandRes] = await Promise.all([fetch("/api/admin/categories"), fetch("/api/admin/brands")]);
      const catJson = await catRes.json().catch(() => ({}));
      const brandJson = await brandRes.json().catch(() => ({}));
      setCategories((catJson.categories || []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
      setBrands((brandJson.brands || []).map((b: { id: string; name: string }) => ({ id: b.id, name: b.name })));

      if (productId) {
        const res = await fetch(`/api/admin/products/${productId}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(json.error || "Không tải được sản phẩm");
          return;
        }
        const p = json.product;
        setF({
          name: p.name || "",
          slug: p.slug || "",
          sku: p.sku || "",
          categoryId: p.categoryId || "",
          brandId: p.brandId || "none",
          status: p.status || "ACTIVE",
          isFeatured: !!p.isFeatured,
          publishedAt: toLocalDatetime(p.publishedAt),
          shortDescription: p.shortDescription || "",
          description: p.description || "",
          price: String(Number(p.price ?? 0)),
          originalPrice: p.originalPrice != null ? String(Number(p.originalPrice)) : "",
          salePrice: p.salePrice != null ? String(Number(p.salePrice)) : "",
          costPrice: p.costPrice != null ? String(Number(p.costPrice)) : "",
          weightGram: String(p.weightGram ?? 0),
          lengthCm: p.lengthCm != null ? String(p.lengthCm) : "",
          widthCm: p.widthCm != null ? String(p.widthCm) : "",
          heightCm: p.heightCm != null ? String(p.heightCm) : "",
          seoTitle: p.seoTitle || "",
          seoDescription: p.seoDescription || "",
          tags: (p.tags || []).join(", "),
        });
        setSlugTouched(true);
        setVariants(
          (p.variants || []).map((v: Record<string, unknown>) => ({
            key: String(v.id),
            id: String(v.id),
            sku: String(v.sku || ""),
            name: String(v.name || ""),
            color: String(v.color || ""),
            size: String(v.size || ""),
            pattern: String(v.pattern || ""),
            price: String(Number(v.price ?? 0)),
            originalPrice: v.originalPrice != null ? String(Number(v.originalPrice)) : "",
            salePrice: v.salePrice != null ? String(Number(v.salePrice)) : "",
            stock: String((v.inventory as { quantity?: number } | null)?.quantity ?? 0),
            isActive: v.isActive !== false,
          }))
        );
        setImages(
          (p.images || []).map((img: ManagedImage, i: number) => ({
            id: img.id,
            url: img.url,
            thumbUrl: img.thumbUrl ?? undefined,
            smUrl: img.smUrl ?? undefined,
            mdUrl: img.mdUrl ?? undefined,
            lgUrl: img.lgUrl ?? undefined,
            alt: img.alt ?? "",
            width: img.width ?? undefined,
            height: img.height ?? undefined,
            sizeBytes: img.sizeBytes ?? undefined,
            lqip: img.lqip ?? undefined,
            sortOrder: i,
            isPrimary: !!img.isPrimary,
            variantId: img.variantId ?? null,
          }))
        );
        setVideos(
          (p.videos || []).map((v: ManagedVideo, i: number) => ({
            url: v.url,
            thumbnailUrl: v.thumbnailUrl ?? null,
            title: v.title ?? "",
            sizeBytes: v.sizeBytes ?? 0,
            sortOrder: i,
          }))
        );
        setRelatedIds(p.relatedIds || []);
      }
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load]);

  // Tìm sản phẩm liên quan
  useEffect(() => {
    if (relatedQuery.trim().length < 1) {
      setRelatedResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearchingRelated(true);
      try {
        const res = await fetch(`/api/admin/products?q=${encodeURIComponent(relatedQuery.trim())}&limit=8`);
        const json = await res.json().catch(() => ({}));
        setRelatedResults((json.items || []).filter((i: { id: string }) => i.id !== productId));
      } finally {
        setSearchingRelated(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [relatedQuery, productId]);

  const variantOptions = useMemo(
    () => variants.map((v) => ({ id: v.id, name: v.name || v.sku || "Chưa đặt tên" })),
    [variants]
  );

  function onNameChange(value: string) {
    setF((prev) => ({
      ...prev,
      name: value,
      slug: slugTouched ? prev.slug : slugifyClient(value),
      seoTitle: prev.seoTitle || "",
    }));
  }

  function updateVariant(key: string, field: keyof VariantRow, value: string | boolean) {
    setVariants((list) => list.map((v) => (v.key === key ? { ...v, [field]: value } : v)));
  }

  function addVariant() {
    const n = variants.length + 1;
    const baseSku = f.sku.trim() || "NEA-SKU";
    setVariants((list) => [
      ...list,
      {
        key: `v-${Date.now()}-${n}`,
        sku: `${baseSku}-V${n}`,
        name: `Phân loại ${n}`,
        color: "",
        size: "",
        pattern: "",
        price: f.price || "0",
        originalPrice: f.originalPrice || "",
        salePrice: f.salePrice || "",
        stock: "0",
        isActive: true,
      },
    ]);
  }

  function removeVariant(key: string) {
    if (variants.length <= 1) {
      toast.error("Sản phẩm cần ít nhất 1 biến thể");
      return;
    }
    const target = variants.find((v) => v.key === key);
    if (target?.id && !confirm("Xóa biến thể này? Tồn kho và lịch sử kho của biến thể sẽ bị xóa (không thể hoàn tác).")) return;
    setVariants((list) => list.filter((v) => v.key !== key));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.name.trim().length < 3) return toast.error("Tên sản phẩm tối thiểu 3 ký tự");
    if (!/^[a-z0-9-]+$/.test(f.slug)) return toast.error("Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang");
    if (f.sku.trim().length < 2) return toast.error("Nhập mã SKU sản phẩm");
    if (!f.categoryId) return toast.error("Chọn danh mục");
    if (!f.price || Number(f.price) < 0) return toast.error("Nhập giá bán hợp lệ");
    for (const v of variants) {
      if (!v.sku.trim() || !v.name.trim()) return toast.error("Mỗi biến thể cần có SKU và tên phân loại");
      if (Number(v.price) < 0 || !isFinite(Number(v.price))) return toast.error(`Giá biến thể "${v.name}" không hợp lệ`);
    }

    const payload = {
      name: f.name.trim(),
      slug: f.slug.trim(),
      sku: f.sku.trim(),
      categoryId: f.categoryId,
      brandId: f.brandId === "none" ? null : f.brandId,
      shortDescription: f.shortDescription,
      description: f.description,
      price: Number(f.price),
      originalPrice: numOrNull(f.originalPrice),
      salePrice: numOrNull(f.salePrice),
      ...(canViewCost ? { costPrice: numOrNull(f.costPrice) } : {}),
      status: f.status,
      isFeatured: f.isFeatured,
      weightGram: Math.max(0, Math.round(Number(f.weightGram) || 0)),
      lengthCm: numOrNull(f.lengthCm),
      widthCm: numOrNull(f.widthCm),
      heightCm: numOrNull(f.heightCm),
      seoTitle: f.seoTitle,
      seoDescription: f.seoDescription,
      tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
      publishedAt: f.status === "SCHEDULED" && f.publishedAt ? new Date(f.publishedAt).toISOString() : null,
      variants: variants.map((v) => ({
        id: v.id,
        sku: v.sku.trim(),
        name: v.name.trim(),
        color: v.color,
        size: v.size,
        pattern: v.pattern,
        price: Number(v.price),
        originalPrice: numOrNull(v.originalPrice),
        salePrice: numOrNull(v.salePrice),
        image: "",
        stock: Math.max(0, Math.round(Number(v.stock) || 0)),
        isActive: v.isActive,
      })),
      images: images.map((img, i) => ({
        id: img.id,
        url: img.url,
        thumbUrl: img.thumbUrl,
        smUrl: img.smUrl,
        mdUrl: img.mdUrl,
        lgUrl: img.lgUrl,
        alt: img.alt || f.name.trim(),
        width: img.width,
        height: img.height,
        sizeBytes: img.sizeBytes,
        lqip: img.lqip,
        sortOrder: i,
        isPrimary: !!img.isPrimary,
        variantId: img.variantId || null,
      })),
      videos: videos.map((v, i) => ({
        url: v.url,
        thumbnailUrl: v.thumbnailUrl || undefined,
        title: v.title || undefined,
        sortOrder: i,
        sizeBytes: v.sizeBytes,
      })),
      relatedIds,
    };

    setSaving(true);
    try {
      const res = await fetch(isEdit ? `/api/admin/products/${productId}` : "/api/admin/products", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không lưu được sản phẩm");
        return;
      }
      toast.success(json.message || "Đã lưu sản phẩm");
      if (!isEdit && json.product?.id) {
        router.push(`/admin/san-pham/${json.product.id}`);
      } else {
        router.refresh();
        // Tải lại dữ liệu để nhận ID biến thể/ảnh mới
        setLoading(true);
        await load();
      }
    } catch {
      toast.error("Không kết nối được máy chủ");
    } finally {
      setSaving(false);
    }
  }

  async function removeProduct() {
    if (!productId || !confirm("Xóa sản phẩm này? Hành động không thể hoàn tác.")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không xóa được sản phẩm");
        return;
      }
      toast.success("Đã xóa sản phẩm");
      router.push("/admin/san-pham");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang tải sản phẩm...
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm" type="button"><Link href="/admin/san-pham"><ArrowLeft className="h-4 w-4" /></Link></Button>
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink">{isEdit ? "Sửa sản phẩm" : "Thêm sản phẩm mới"}</h1>
            <p className="text-xs text-ink-muted">{isEdit ? `ID: ${productId}` : "Sản phẩm mới sẽ hiển thị theo trạng thái bạn chọn."}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isEdit && (
            <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={removeProduct} disabled={deleting}>
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />} Xóa
            </Button>
          )}
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
            {saving ? "Đang lưu..." : "Lưu sản phẩm"}
          </Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {/* Thông tin cơ bản */}
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Thông tin cơ bản</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pName">Tên sản phẩm *</Label>
                <Input id="pName" value={f.name} onChange={(e) => onNameChange(e.target.value)} placeholder="VD: Bút gel nét mảnh NEA Pastel 0.5mm" maxLength={200} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pSlug">Slug (URL) *</Label>
                <Input
                  id="pSlug"
                  value={f.slug}
                  onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase()); }}
                  placeholder="but-gel-nea-pastel"
                  maxLength={200}
                />
                <p className="text-[11px] text-ink-light">/san-pham/{f.slug || "..."}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pSku">Mã SKU sản phẩm *</Label>
                <Input id="pSku" value={f.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} placeholder="NEA-BG-001" maxLength={60} />
              </div>
              <div className="space-y-1.5">
                <Label>Danh mục *</Label>
                <Select value={f.categoryId} onValueChange={(v) => set("categoryId", v)}>
                  <SelectTrigger><SelectValue placeholder="Chọn danh mục" /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Thương hiệu</Label>
                <Select value={f.brandId} onValueChange={(v) => set("brandId", v)}>
                  <SelectTrigger><SelectValue placeholder="Không có" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Không có</SelectItem>
                    {brands.map((b) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pShort">Mô tả ngắn</Label>
                <Textarea id="pShort" value={f.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} rows={2} maxLength={500} placeholder="Một vài câu giới thiệu ngắn gọn, hấp dẫn..." />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pDesc">Mô tả chi tiết (hỗ trợ HTML cơ bản: h2, p, ul, li, strong...)</Label>
                <Textarea id="pDesc" value={f.description} onChange={(e) => set("description", e.target.value)} rows={7} maxLength={20000} placeholder="<h2>Chất liệu</h2><p>...</p>" className="font-mono text-xs" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pTags">Thẻ tìm kiếm (phân tách bằng dấu phẩy)</Label>
                <Input id="pTags" value={f.tags} onChange={(e) => set("tags", e.target.value)} placeholder="bút gel, pastel, học sinh, văn phòng" />
              </div>
            </div>
          </Card>

          {/* Giá */}
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Giá bán</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="pPrice">Giá bán (₫) *</Label>
                <Input id="pPrice" type="number" min={0} step={1000} value={f.price} onChange={(e) => set("price", e.target.value)} placeholder="25000" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pOriginal">Giá gốc (₫)</Label>
                <Input id="pOriginal" type="number" min={0} step={1000} value={f.originalPrice} onChange={(e) => set("originalPrice", e.target.value)} placeholder="30000" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pSale">Giá khuyến mãi (₫)</Label>
                <Input id="pSale" type="number" min={0} step={1000} value={f.salePrice} onChange={(e) => set("salePrice", e.target.value)} placeholder="Để trống nếu không giảm" />
              </div>
              {canViewCost ? (
                <div className="space-y-1.5">
                  <Label htmlFor="pCost">Giá nhập hàng (₫, chỉ admin thấy)</Label>
                  <Input id="pCost" type="number" min={0} step={1000} value={f.costPrice} onChange={(e) => set("costPrice", e.target.value)} placeholder="12000" />
                </div>
              ) : (
                <div className="rounded-lg bg-cream-50 p-3 text-[11px] text-ink-muted">Bạn không có quyền xem/giá nhập hàng.</div>
              )}
            </div>
            <p className="mt-2 text-[11px] text-ink-light">
              Giá khuyến mãi chỉ được lưu khi nhỏ hơn giá bán. Giá hiển thị = giá khuyến mãi (nếu có), giá gốc dùng để gạch ngang.
              {Number(f.price) > 0 && Number(f.salePrice) > 0 && Number(f.salePrice) < Number(f.price) && (
                <span className="ml-1 font-medium text-brand-700">Xem trước: {formatVND(f.salePrice)} <s>{formatVND(f.price)}</s></span>
              )}
            </p>

            <div className="mt-4 grid gap-4 border-t border-cream-200 pt-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="pWeight">Khối lượng (g)</Label>
                <Input id="pWeight" type="number" min={0} value={f.weightGram} onChange={(e) => set("weightGram", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pLen">Dài (cm)</Label>
                <Input id="pLen" type="number" min={0} step="0.1" value={f.lengthCm} onChange={(e) => set("lengthCm", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pWid">Rộng (cm)</Label>
                <Input id="pWid" type="number" min={0} step="0.1" value={f.widthCm} onChange={(e) => set("widthCm", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pHei">Cao (cm)</Label>
                <Input id="pHei" type="number" min={0} step="0.1" value={f.heightCm} onChange={(e) => set("heightCm", e.target.value)} />
              </div>
            </div>
          </Card>

          {/* Biến thể */}
          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Biến thể ({variants.length})</h2>
                <p className="text-xs text-ink-muted">Màu sắc, kích thước, mẫu mã – mỗi biến thể có SKU, giá, tồn kho, ảnh riêng (tối đa 10 biến thể/sản phẩm, có thể mở rộng).</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addVariant} disabled={variants.length >= 50}>
                <Plus className="mr-1 h-4 w-4" /> Thêm biến thể
              </Button>
            </div>

            <div className="space-y-3">
              {variants.map((v, index) => (
                <div key={v.key} className={cn("rounded-xl border p-3.5", v.isActive ? "border-cream-300 bg-cream-50/50" : "border-stone-200 bg-stone-50 opacity-75")}>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-muted">Biến thể #{index + 1}{v.id ? "" : " (mới)"}</span>
                    <div className="flex items-center gap-2">
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-muted">
                        <Checkbox checked={v.isActive} onCheckedChange={(c) => updateVariant(v.key, "isActive", c === true)} /> Đang bán
                      </label>
                      <button type="button" onClick={() => removeVariant(v.key)} className="rounded-lg p-1 text-ink-light hover:bg-red-50 hover:text-red-500" aria-label="Xóa biến thể">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                    <div className="space-y-1">
                      <Label className="text-[11px]">SKU biến thể *</Label>
                      <Input value={v.sku} onChange={(e) => updateVariant(v.key, "sku", e.target.value.toUpperCase())} className="h-9 text-xs" placeholder="NEA-BG-001-PINK" />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-[11px]">Tên phân loại *</Label>
                      <Input value={v.name} onChange={(e) => updateVariant(v.key, "name", e.target.value)} className="h-9 text-xs" placeholder="Hồng pastel / 0.5mm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Giá bán (₫) *</Label>
                      <Input type="number" min={0} step={1000} value={v.price} onChange={(e) => updateVariant(v.key, "price", e.target.value)} className="h-9 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Giá gốc (₫)</Label>
                      <Input type="number" min={0} step={1000} value={v.originalPrice} onChange={(e) => updateVariant(v.key, "originalPrice", e.target.value)} className="h-9 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Giá KM (₫)</Label>
                      <Input type="number" min={0} step={1000} value={v.salePrice} onChange={(e) => updateVariant(v.key, "salePrice", e.target.value)} className="h-9 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Tồn kho</Label>
                      <Input type="number" min={0} value={v.stock} onChange={(e) => updateVariant(v.key, "stock", e.target.value)} className="h-9 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Màu sắc</Label>
                      <Input value={v.color} onChange={(e) => updateVariant(v.key, "color", e.target.value)} className="h-9 text-xs" placeholder="Hồng pastel" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Kích thước</Label>
                      <Input value={v.size} onChange={(e) => updateVariant(v.key, "size", e.target.value)} className="h-9 text-xs" placeholder="A5 / 0.5mm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Mẫu mã</Label>
                      <Input value={v.pattern} onChange={(e) => updateVariant(v.key, "pattern", e.target.value)} className="h-9 text-xs" placeholder="Chấm bi / Kẻ ngang" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Media */}
          {canManageMedia ? (
            <MediaManager
              images={images}
              videos={videos}
              onChangeImages={setImages}
              onChangeVideos={setVideos}
              variants={variantOptions}
              maxImages={12}
            />
          ) : (
            <Card className="p-5 text-sm text-ink-muted">Bạn không có quyền quản lý media.</Card>
          )}
        </div>

        {/* Cột phải */}
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Trạng thái & hiển thị</h2>
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>Trạng thái sản phẩm</Label>
                <Select value={f.status} onValueChange={(v) => set("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {f.status === "DRAFT" && <p className="text-[11px] text-ink-light">Bản nháp không hiển thị trên cửa hàng.</p>}
                {f.status === "SCHEDULED" && <p className="text-[11px] text-ink-light">Sản phẩm sẽ tự chuyển sang “Đang kinh doanh” khi đến giờ hẹn (khi có truy cập admin/cửa hàng).</p>}
              </div>
              {f.status === "SCHEDULED" && (
                <div className="space-y-1.5">
                  <Label htmlFor="pPublished">Thời gian đăng</Label>
                  <Input id="pPublished" type="datetime-local" value={f.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} />
                </div>
              )}
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-cream-200 p-3">
                <span>
                  <span className="block text-sm font-medium text-ink">Sản phẩm nổi bật</span>
                  <span className="block text-[11px] text-ink-muted">Hiển thị ở trang chủ nếu được chọn</span>
                </span>
                <Switch checked={f.isFeatured} onCheckedChange={(v) => set("isFeatured", v)} />
              </label>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-1 font-display text-lg font-semibold text-ink">Sản phẩm liên quan</h2>
            <p className="mb-3 text-xs text-ink-muted">Gợi ý thêm khi khách xem sản phẩm này. Nếu để trống, hệ thống tự gợi ý cùng danh mục.</p>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
              <Input value={relatedQuery} onChange={(e) => setRelatedQuery(e.target.value)} placeholder="Tìm sản phẩm để thêm..." className="pl-9" />
            </div>
            {relatedQuery.trim() && (
              <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-cream-200">
                {searchingRelated ? (
                  <p className="p-3 text-center text-xs text-ink-muted"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></p>
                ) : relatedResults.length === 0 ? (
                  <p className="p-3 text-center text-xs text-ink-muted">Không tìm thấy sản phẩm</p>
                ) : (
                  relatedResults.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      disabled={relatedIds.includes(r.id)}
                      onClick={() => {
                        setRelatedIds((ids) => [...ids, r.id]);
                        setRelatedMap((m) => ({ ...m, [r.id]: { name: r.name, slug: "" } }));
                        setRelatedQuery("");
                        setRelatedResults([]);
                      }}
                      className="flex w-full items-center justify-between gap-2 border-b border-cream-100 px-3 py-2 text-left text-xs last:border-0 hover:bg-cream-50 disabled:opacity-40"
                    >
                      <span className="line-clamp-1">{r.name}</span>
                      <span className="shrink-0 text-ink-light">{r.sku}</span>
                    </button>
                  ))
                )}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {relatedIds.map((id) => (
                <span key={id} className="flex items-center gap-1 rounded-full bg-cream-200 px-2.5 py-1 text-xs text-brand-800">
                  {relatedMap[id]?.name || id.slice(0, 8)}
                  <button
                    type="button"
                    onClick={() => setRelatedIds((ids) => ids.filter((x) => x !== id))}
                    className="rounded-full hover:bg-cream-300"
                    aria-label="Bỏ chọn"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {relatedIds.length === 0 && <p className="text-xs text-ink-light">Chưa chọn sản phẩm liên quan.</p>}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">SEO</h2>
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="pSeoTitle">Meta Title</Label>
                <Input id="pSeoTitle" value={f.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} placeholder={f.name || "Tiêu đề SEO"} maxLength={200} />
                <p className="text-[11px] text-ink-light">{f.seoTitle.length}/200 · để trống sẽ dùng tên sản phẩm</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pSeoDesc">Meta Description</Label>
                <Textarea id="pSeoDesc" value={f.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} rows={3} maxLength={400} placeholder="Mô tả hiển thị trên Google (150–160 ký tự là đẹp)..." />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}

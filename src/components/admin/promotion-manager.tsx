"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Percent, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/controls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Option { id: string; name: string }

interface CouponRow {
  id: string; code: string; name: string; type: string; value: string; minOrderValue: string | null; maxDiscount: string | null;
  usageLimit: number | null; usedCount: number; perCustomerLimit: number | null; appliesTo: string;
  startsAt: string | null; endsAt: string | null; isActive: boolean;
  products: { productId: string }[]; categories: { categoryId: string }[];
  _count?: { orders: number };
}

interface PromotionRow {
  id: string; name: string; slug: string; type: string; description: string | null; discountPercent: string | null; discountAmount: string | null;
  minOrderValue: string | null; minQuantity: number | null; isActive: boolean; isFeatured: boolean;
  startsAt: string | null; endsAt: string | null; image: string | null; giftProductId: string | null;
  products: { productId: string }[]; categories: { categoryId: string }[];
  tiers: { id: string; name: string; minQty: number; maxQty: number | null; discountPercent: string }[];
}

interface TierRow { id: string; name: string; minQty: number; maxQty: number | null; discountPercent: string; isActive: boolean }

const COUPON_TYPE_LABEL: Record<string, string> = { PERCENT: "Giảm %", FIXED: "Giảm tiền", FREE_SHIPPING: "Miễn phí ship" };
const PROMO_TYPE_LABEL: Record<string, string> = { PRODUCT: "Sản phẩm", CATEGORY: "Danh mục", COMBO: "Combo", BULK: "Mua nhiều giảm", GIFT: "Quà tặng" };

function toLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const EMPTY_COUPON = {
  code: "", name: "", description: "", type: "PERCENT", value: "10", minOrderValue: "", maxDiscount: "",
  usageLimit: "", perCustomerLimit: "", appliesTo: "ALL", startsAt: "", endsAt: "", isActive: true,
  productIds: [] as string[], categoryIds: [] as string[],
};

const EMPTY_PROMO = {
  name: "", slug: "", type: "PRODUCT", description: "", discountPercent: "", discountAmount: "",
  minOrderValue: "", minQuantity: "", isActive: true, isFeatured: false, startsAt: "", endsAt: "",
  image: "", productIds: [] as string[], categoryIds: [] as string[], giftProductId: "none",
};

export function PromotionManager() {
  const [tab, setTab] = useState("coupons");
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [promotions, setPromotions] = useState<PromotionRow[]>([]);
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [loading, setLoading] = useState(true);

  const [couponOpen, setCouponOpen] = useState(false);
  const [couponEditId, setCouponEditId] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON);

  const [promoOpen, setPromoOpen] = useState(false);
  const [promoEditId, setPromoEditId] = useState<string | null>(null);
  const [promoForm, setPromoForm] = useState(EMPTY_PROMO);

  const [tierForm, setTierForm] = useState({ name: "", minQty: "", maxQty: "", discountPercent: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, p, t, prod, cat] = await Promise.all([
        fetch("/api/admin/coupons", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/promotions", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/tiers", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/products?limit=100", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/categories", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      ]);
      setCoupons(c.coupons || []);
      setPromotions(p.promotions || []);
      setTiers(t.tiers || []);
      setProducts((prod.items || []).map((x: Option) => ({ id: x.id, name: x.name })));
      setCategories((cat.categories || []).map((x: Option) => ({ id: x.id, name: x.name })));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  /* ── Mã giảm giá ── */
  function openCouponCreate() {
    setCouponEditId(null);
    setCouponForm(EMPTY_COUPON);
    setCouponOpen(true);
  }
  function openCouponEdit(c: CouponRow) {
    setCouponEditId(c.id);
    setCouponForm({
      code: c.code, name: c.name, description: "", type: c.type, value: String(Number(c.value)),
      minOrderValue: c.minOrderValue != null ? String(Number(c.minOrderValue)) : "",
      maxDiscount: c.maxDiscount != null ? String(Number(c.maxDiscount)) : "",
      usageLimit: c.usageLimit != null ? String(c.usageLimit) : "",
      perCustomerLimit: c.perCustomerLimit != null ? String(c.perCustomerLimit) : "",
      appliesTo: c.appliesTo, startsAt: toLocal(c.startsAt), endsAt: toLocal(c.endsAt), isActive: c.isActive,
      productIds: c.products.map((p) => p.productId), categoryIds: c.categories.map((x) => x.categoryId),
    });
    setCouponOpen(true);
  }

  async function saveCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (couponForm.code.trim().length < 2) return toast.error("Nhập mã giảm giá");
    if (couponForm.name.trim().length < 2) return toast.error("Nhập tên chương trình");
    setSaving(true);
    try {
      const payload = {
        code: couponForm.code.trim().toUpperCase(), name: couponForm.name.trim(), description: couponForm.description,
        type: couponForm.type, value: Number(couponForm.value) || 0,
        minOrderValue: couponForm.minOrderValue ? Number(couponForm.minOrderValue) : null,
        maxDiscount: couponForm.maxDiscount ? Number(couponForm.maxDiscount) : null,
        usageLimit: couponForm.usageLimit ? Number(couponForm.usageLimit) : null,
        perCustomerLimit: couponForm.perCustomerLimit ? Number(couponForm.perCustomerLimit) : null,
        appliesTo: couponForm.appliesTo, productIds: couponForm.productIds, categoryIds: couponForm.categoryIds,
        startsAt: couponForm.startsAt ? new Date(couponForm.startsAt).toISOString() : null,
        endsAt: couponForm.endsAt ? new Date(couponForm.endsAt).toISOString() : null,
        isActive: couponForm.isActive,
      };
      const res = await fetch(couponEditId ? `/api/admin/coupons/${couponEditId}` : "/api/admin/coupons", {
        method: couponEditId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không lưu được mã giảm giá");
      toast.success(json.message || "Đã lưu mã giảm giá");
      setCouponOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function toggleCouponActive(c: CouponRow) {
    const res = await fetch(`/api/admin/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: c.code, name: c.name, description: "", type: c.type, value: Number(c.value),
        minOrderValue: c.minOrderValue != null ? Number(c.minOrderValue) : null,
        maxDiscount: c.maxDiscount != null ? Number(c.maxDiscount) : null,
        usageLimit: c.usageLimit, perCustomerLimit: c.perCustomerLimit, appliesTo: c.appliesTo,
        productIds: c.products.map((p) => p.productId), categoryIds: c.categories.map((x) => x.categoryId),
        startsAt: c.startsAt, endsAt: c.endsAt, isActive: !c.isActive,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error || "Không cập nhật được");
    toast.success(!c.isActive ? "Đã kích hoạt mã" : "Đã khóa mã");
    load();
  }

  async function deleteCoupon(c: CouponRow) {
    if (!confirm(`Xóa mã "${c.code}"?`)) return;
    const res = await fetch(`/api/admin/coupons/${c.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error || "Không xóa được mã");
    toast.success("Đã xóa mã giảm giá");
    load();
  }

  /* ── Khuyến mãi ── */
  function openPromoCreate() {
    setPromoEditId(null);
    setPromoForm(EMPTY_PROMO);
    setPromoOpen(true);
  }
  function openPromoEdit(p: PromotionRow) {
    setPromoEditId(p.id);
    setPromoForm({
      name: p.name, slug: p.slug, type: p.type, description: p.description || "",
      discountPercent: p.discountPercent != null ? String(Number(p.discountPercent)) : "",
      discountAmount: p.discountAmount != null ? String(Number(p.discountAmount)) : "",
      minOrderValue: p.minOrderValue != null ? String(Number(p.minOrderValue)) : "",
      minQuantity: p.minQuantity != null ? String(p.minQuantity) : "",
      isActive: p.isActive, isFeatured: p.isFeatured, startsAt: toLocal(p.startsAt), endsAt: toLocal(p.endsAt),
      image: p.image || "", productIds: p.products.map((x) => x.productId), categoryIds: p.categories.map((x) => x.categoryId),
      giftProductId: p.giftProductId || "none",
    });
    setPromoOpen(true);
  }

  async function savePromo(e: React.FormEvent) {
    e.preventDefault();
    if (promoForm.name.trim().length < 2) return toast.error("Nhập tên khuyến mãi");
    if (!/^[a-z0-9-]+$/.test(promoForm.slug)) return toast.error("Slug chỉ gồm chữ thường không dấu, số, gạch ngang");
    setSaving(true);
    try {
      const payload = {
        name: promoForm.name.trim(), slug: promoForm.slug.trim(), type: promoForm.type, description: promoForm.description,
        discountPercent: promoForm.discountPercent ? Number(promoForm.discountPercent) : null,
        discountAmount: promoForm.discountAmount ? Number(promoForm.discountAmount) : null,
        minOrderValue: promoForm.minOrderValue ? Number(promoForm.minOrderValue) : null,
        minQuantity: promoForm.minQuantity ? Number(promoForm.minQuantity) : null,
        isActive: promoForm.isActive, isFeatured: promoForm.isFeatured,
        startsAt: promoForm.startsAt ? new Date(promoForm.startsAt).toISOString() : null,
        endsAt: promoForm.endsAt ? new Date(promoForm.endsAt).toISOString() : null,
        image: promoForm.image, productIds: promoForm.productIds, categoryIds: promoForm.categoryIds,
        giftProductId: promoForm.giftProductId === "none" ? null : promoForm.giftProductId,
      };
      const res = await fetch(promoEditId ? `/api/admin/promotions/${promoEditId}` : "/api/admin/promotions", {
        method: promoEditId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không lưu được khuyến mãi");
      toast.success(json.message || "Đã lưu khuyến mãi");
      setPromoOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function togglePromoActive(p: PromotionRow) {
    const res = await fetch(`/api/admin/promotions/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: p.name, slug: p.slug, type: p.type, description: p.description || "",
        discountPercent: p.discountPercent != null ? Number(p.discountPercent) : null,
        discountAmount: p.discountAmount != null ? Number(p.discountAmount) : null,
        minOrderValue: p.minOrderValue != null ? Number(p.minOrderValue) : null,
        minQuantity: p.minQuantity, isActive: !p.isActive, isFeatured: p.isFeatured,
        startsAt: p.startsAt, endsAt: p.endsAt, image: p.image || "",
        productIds: p.products.map((x) => x.productId), categoryIds: p.categories.map((x) => x.categoryId),
        giftProductId: p.giftProductId, tiers: p.tiers.map((t) => ({ name: t.name, minQty: t.minQty, maxQty: t.maxQty, discountPercent: Number(t.discountPercent) })),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error || "Không cập nhật được");
    toast.success(!p.isActive ? "Đã kích hoạt khuyến mãi" : "Đã tạm dừng khuyến mãi");
    load();
  }

  async function deletePromo(p: PromotionRow) {
    if (!confirm(`Xóa khuyến mãi "${p.name}"?`)) return;
    const res = await fetch(`/api/admin/promotions/${p.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error || "Không xóa được khuyến mãi");
    toast.success("Đã xóa khuyến mãi");
    load();
  }

  /* ── Tier mua nhiều giảm giá ── */
  async function addTier(e: React.FormEvent) {
    e.preventDefault();
    const minQty = Number(tierForm.minQty);
    const maxQty = tierForm.maxQty ? Number(tierForm.maxQty) : null;
    const pct = Number(tierForm.discountPercent);
    if (!minQty || minQty < 1) return toast.error("Số lượng tối thiểu phải ≥ 1");
    if (maxQty != null && maxQty < minQty) return toast.error("Số lượng tối đa phải ≥ tối thiểu");
    if (!isFinite(pct) || pct <= 0 || pct > 100) return toast.error("Phần trăm giảm phải trong khoảng 1–100");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tiers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tierForm.name.trim() || `Mua ${minQty}${maxQty ? `–${maxQty}` : "+"} giảm ${pct}%`,
          minQty, maxQty, discountPercent: pct, isActive: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không thêm được bậc giảm giá");
      toast.success(json.message || "Đã thêm bậc giảm giá");
      setTierForm({ name: "", minQty: "", maxQty: "", discountPercent: "" });
      load();
    } finally {
      setSaving(false);
    }
  }

  async function toggleTier(t: TierRow) {
    const res = await fetch(`/api/admin/tiers/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !t.isActive }),
    });
    if (res.ok) { toast.success(!t.isActive ? "Đã bật bậc giảm giá" : "Đã tắt bậc giảm giá"); load(); }
    else toast.error("Không cập nhật được");
  }

  async function deleteTier(t: TierRow) {
    if (!confirm(`Xóa bậc "${t.name}"?`)) return;
    const res = await fetch(`/api/admin/tiers/${t.id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Đã xóa bậc giảm giá"); load(); }
  }

  const MultiPicker = ({ options, value, onChange, emptyText }: { options: Option[]; value: string[]; onChange: (ids: string[]) => void; emptyText: string }) => (
    <div className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-cream-200 p-2">
      {options.length === 0 ? (
        <p className="p-2 text-xs text-ink-light">{emptyText}</p>
      ) : (
        options.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-cream-50">
            <input
              type="checkbox"
              checked={value.includes(o.id)}
              onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))}
              className="h-3.5 w-3.5 accent-[#A98B6F]"
            />
            <span className="line-clamp-1">{o.name}</span>
          </label>
        ))
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Khuyến mãi & mã giảm giá</h1>
        <p className="mt-0.5 text-sm text-ink-muted">Mã giảm giá được kiểm tra lại ở server mỗi lần áp dụng và khi tạo đơn hàng.</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="coupons">Mã giảm giá ({coupons.length})</TabsTrigger>
          <TabsTrigger value="promotions">Khuyến mãi ({promotions.length})</TabsTrigger>
          <TabsTrigger value="tiers">Mua nhiều giảm giá ({tiers.length})</TabsTrigger>
        </TabsList>

        {/* ── Coupons ── */}
        <TabsContent value="coupons" className="space-y-3">
          <div className="flex justify-end"><Button size="sm" onClick={openCouponCreate}><Plus className="mr-1 h-4 w-4" /> Thêm mã giảm giá</Button></div>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã</TableHead>
                  <TableHead>Loại / Giá trị</TableHead>
                  <TableHead className="hidden md:table-cell">Điều kiện</TableHead>
                  <TableHead>Đã dùng</TableHead>
                  <TableHead className="hidden lg:table-cell">Thời gian</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
                ) : coupons.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-ink-muted">Chưa có mã giảm giá.</TableCell></TableRow>
                ) : (
                  coupons.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <p className="font-mono text-sm font-semibold text-ink">{c.code}</p>
                        <p className="text-[11px] text-ink-muted">{c.name}</p>
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-medium text-ink">
                          {c.type === "PERCENT" ? `Giảm ${Number(c.value)}%` : c.type === "FIXED" ? `Giảm ${formatVND(c.value)}` : "Miễn phí ship"}
                        </span>
                        {c.maxDiscount != null && <span className="block text-[11px] text-ink-light">Tối đa {formatVND(c.maxDiscount)}</span>}
                      </TableCell>
                      <TableCell className="hidden text-[11px] text-ink-muted md:table-cell">
                        {c.minOrderValue != null ? `Đơn từ ${formatVND(c.minOrderValue)}` : "Không giới hạn"}
                        {c.perCustomerLimit != null && <span className="block">Mỗi khách: {c.perCustomerLimit} lần</span>}
                        <span className="block">{c.appliesTo === "ALL" ? "Toàn cửa hàng" : c.appliesTo === "PRODUCTS" ? `${c.products.length} sản phẩm` : `${c.categories.length} danh mục`}</span>
                      </TableCell>
                      <TableCell className="text-xs">{c.usedCount}{c.usageLimit != null ? ` / ${c.usageLimit}` : ""}</TableCell>
                      <TableCell className="hidden text-[11px] text-ink-muted lg:table-cell">
                        {c.startsAt ? formatDate(c.startsAt) : "—"} → {c.endsAt ? formatDate(c.endsAt) : "∞"}
                      </TableCell>
                      <TableCell>
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", c.isActive ? "bg-sage-100 text-sage-700" : "bg-stone-200 text-stone-600")}>{c.isActive ? "Đang chạy" : "Đã khóa"}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" className="text-xs" onClick={() => openCouponEdit(c)}>Sửa</Button>
                          <Button size="sm" variant="ghost" className="text-xs" onClick={() => toggleCouponActive(c)}>{c.isActive ? "Khóa" : "Bật"}</Button>
                          <Button size="icon-sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => deleteCoupon(c)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* ── Promotions ── */}
        <TabsContent value="promotions" className="space-y-3">
          <div className="flex justify-end"><Button size="sm" onClick={openPromoCreate}><Plus className="mr-1 h-4 w-4" /> Thêm khuyến mãi</Button></div>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Chương trình</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead className="hidden md:table-cell">Ưu đãi</TableHead>
                  <TableHead className="hidden lg:table-cell">Thời gian</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
                ) : promotions.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-ink-muted">Chưa có chương trình khuyến mãi.</TableCell></TableRow>
                ) : (
                  promotions.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="text-sm font-medium text-ink">{p.name} {p.isFeatured && "⭐"}</p>
                        <p className="text-[11px] text-ink-muted">/{p.slug}</p>
                      </TableCell>
                      <TableCell className="text-xs">{PROMO_TYPE_LABEL[p.type] || p.type}</TableCell>
                      <TableCell className="hidden text-xs text-ink-muted md:table-cell">
                        {p.discountPercent != null && <span className="block font-medium text-blush-500">Giảm {Number(p.discountPercent)}%</span>}
                        {p.discountAmount != null && <span className="block font-medium text-blush-500">Giảm {formatVND(p.discountAmount)}</span>}
                        {p.minOrderValue != null && <span className="block">Đơn từ {formatVND(p.minOrderValue)}</span>}
                        {p.tiers.length > 0 && <span className="block">{p.tiers.length} bậc mua nhiều</span>}
                        {p.products.length > 0 && <span className="block">{p.products.length} sản phẩm</span>}
                        {p.categories.length > 0 && <span className="block">{p.categories.length} danh mục</span>}
                      </TableCell>
                      <TableCell className="hidden text-[11px] text-ink-muted lg:table-cell">
                        {p.startsAt ? formatDate(p.startsAt) : "—"} → {p.endsAt ? formatDate(p.endsAt) : "∞"}
                      </TableCell>
                      <TableCell>
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", p.isActive ? "bg-sage-100 text-sage-700" : "bg-stone-200 text-stone-600")}>{p.isActive ? "Đang chạy" : "Tạm dừng"}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" className="text-xs" onClick={() => openPromoEdit(p)}>Sửa</Button>
                          <Button size="sm" variant="ghost" className="text-xs" onClick={() => togglePromoActive(p)}>{p.isActive ? "Dừng" : "Bật"}</Button>
                          <Button size="icon-sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => deletePromo(p)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* ── Tiers ── */}
        <TabsContent value="tiers" className="space-y-3">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Percent className="h-4 w-4 text-brand-500" /> Cấu hình “Mua nhiều giảm giá”</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Giảm giá tự động theo tổng số lượng sản phẩm trong giỏ (áp dụng trước mã giảm giá). Ví dụ: 2–3 món giảm 3%, 4–9 món giảm 5%, từ 10 món giảm 10%.
            </p>
            <form onSubmit={addTier} className="mt-4 grid gap-3 sm:grid-cols-5" noValidate>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">Tên bậc (không bắt buộc)</Label>
                <Input value={tierForm.name} onChange={(e) => setTierForm((f) => ({ ...f, name: e.target.value }))} placeholder="VD: Mua 2–3 món" className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Từ (món) *</Label>
                <Input type="number" min={1} value={tierForm.minQty} onChange={(e) => setTierForm((f) => ({ ...f, minQty: e.target.value }))} placeholder="2" className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Đến (món, trống = ∞)</Label>
                <Input type="number" min={1} value={tierForm.maxQty} onChange={(e) => setTierForm((f) => ({ ...f, maxQty: e.target.value }))} placeholder="3" className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Giảm (%) *</Label>
                <Input type="number" min={0} max={100} step="0.5" value={tierForm.discountPercent} onChange={(e) => setTierForm((f) => ({ ...f, discountPercent: e.target.value }))} placeholder="3" className="h-9" />
              </div>
              <div className="sm:col-span-5">
                <Button type="submit" size="sm" disabled={saving}>{saving && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />} <Plus className="mr-1 h-3.5 w-3.5" /> Thêm bậc giảm giá</Button>
              </div>
            </form>
          </Card>

          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên bậc</TableHead>
                  <TableHead>Số lượng</TableHead>
                  <TableHead>Giảm</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tiers.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-ink-muted">Chưa cấu hình bậc giảm giá nào.</TableCell></TableRow>
                ) : (
                  tiers.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-sm font-medium text-ink">{t.name}</TableCell>
                      <TableCell className="text-sm">{t.minQty}{t.maxQty ? ` – ${t.maxQty}` : "+"} món</TableCell>
                      <TableCell className="font-semibold text-blush-500">-{Number(t.discountPercent)}%</TableCell>
                      <TableCell>
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", t.isActive ? "bg-sage-100 text-sage-700" : "bg-stone-200 text-stone-600")}>{t.isActive ? "Đang áp dụng" : "Tắt"}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" className="text-xs" onClick={() => toggleTier(t)}>{t.isActive ? "Tắt" : "Bật"}</Button>
                          <Button size="icon-sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => deleteTier(t)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Coupon */}
      <Dialog open={couponOpen} onOpenChange={setCouponOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{couponEditId ? "Sửa mã giảm giá" : "Thêm mã giảm giá"}</DialogTitle>
            <DialogDescription>Mã được tự động viết hoa. Điều kiện được kiểm tra lại ở server khi khách áp dụng và khi đặt hàng.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveCoupon} className="grid gap-3.5 sm:grid-cols-2" noValidate>
            <div className="space-y-1.5">
              <Label>Mã giảm giá *</Label>
              <Input value={couponForm.code} onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="NEA10" maxLength={40} />
            </div>
            <div className="space-y-1.5">
              <Label>Tên chương trình *</Label>
              <Input value={couponForm.name} onChange={(e) => setCouponForm((f) => ({ ...f, name: e.target.value }))} placeholder="Giảm 10% cho thành viên mới" maxLength={150} />
            </div>
            <div className="space-y-1.5">
              <Label>Loại giảm giá</Label>
              <Select value={couponForm.type} onValueChange={(v) => setCouponForm((f) => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENT">Giảm theo phần trăm</SelectItem>
                  <SelectItem value="FIXED">Giảm theo số tiền</SelectItem>
                  <SelectItem value="FREE_SHIPPING">Miễn phí vận chuyển</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{couponForm.type === "PERCENT" ? "Phần trăm giảm (%) *" : "Số tiền giảm (₫)"}</Label>
              <Input type="number" min={0} value={couponForm.value} onChange={(e) => setCouponForm((f) => ({ ...f, value: e.target.value }))} disabled={couponForm.type === "FREE_SHIPPING"} />
            </div>
            <div className="space-y-1.5">
              <Label>Giá trị đơn tối thiểu (₫)</Label>
              <Input type="number" min={0} value={couponForm.minOrderValue} onChange={(e) => setCouponForm((f) => ({ ...f, minOrderValue: e.target.value }))} placeholder="VD: 199000" />
            </div>
            <div className="space-y-1.5">
              <Label>Giảm tối đa (₫) – cho mã %</Label>
              <Input type="number" min={0} value={couponForm.maxDiscount} onChange={(e) => setCouponForm((f) => ({ ...f, maxDiscount: e.target.value }))} placeholder="VD: 50000" />
            </div>
            <div className="space-y-1.5">
              <Label>Tổng số lần sử dụng (trống = không giới hạn)</Label>
              <Input type="number" min={1} value={couponForm.usageLimit} onChange={(e) => setCouponForm((f) => ({ ...f, usageLimit: e.target.value }))} placeholder="VD: 100" />
            </div>
            <div className="space-y-1.5">
              <Label>Giới hạn mỗi khách (trống = không giới hạn)</Label>
              <Input type="number" min={1} value={couponForm.perCustomerLimit} onChange={(e) => setCouponForm((f) => ({ ...f, perCustomerLimit: e.target.value }))} placeholder="VD: 1" />
            </div>
            <div className="space-y-1.5">
              <Label>Bắt đầu</Label>
              <Input type="datetime-local" value={couponForm.startsAt} onChange={(e) => setCouponForm((f) => ({ ...f, startsAt: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Kết thúc</Label>
              <Input type="datetime-local" value={couponForm.endsAt} onChange={(e) => setCouponForm((f) => ({ ...f, endsAt: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Phạm vi áp dụng</Label>
              <Select value={couponForm.appliesTo} onValueChange={(v) => setCouponForm((f) => ({ ...f, appliesTo: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Toàn cửa hàng</SelectItem>
                  <SelectItem value="PRODUCTS">Sản phẩm cụ thể</SelectItem>
                  <SelectItem value="CATEGORIES">Danh mục cụ thể</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3">
              <span className="text-sm font-medium">Kích hoạt</span>
              <Switch checked={couponForm.isActive} onCheckedChange={(v) => setCouponForm((f) => ({ ...f, isActive: v }))} />
            </label>
            {couponForm.appliesTo === "PRODUCTS" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Chọn sản phẩm áp dụng</Label>
                <MultiPicker options={products} value={couponForm.productIds} onChange={(ids) => setCouponForm((f) => ({ ...f, productIds: ids }))} emptyText="Chưa có sản phẩm" />
              </div>
            )}
            {couponForm.appliesTo === "CATEGORIES" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Chọn danh mục áp dụng</Label>
                <MultiPicker options={categories} value={couponForm.categoryIds} onChange={(ids) => setCouponForm((f) => ({ ...f, categoryIds: ids }))} emptyText="Chưa có danh mục" />
              </div>
            )}
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setCouponOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} {couponEditId ? "Lưu thay đổi" : "Tạo mã"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Promotion */}
      <Dialog open={promoOpen} onOpenChange={setPromoOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{promoEditId ? "Sửa khuyến mãi" : "Thêm khuyến mãi"}</DialogTitle>
            <DialogDescription>Chương trình được hiển thị ở mục “Bộ sưu tập & chương trình” trên trang chủ khi kích hoạt.</DialogDescription>
          </DialogHeader>
          <form onSubmit={savePromo} className="grid gap-3.5 sm:grid-cols-2" noValidate>
            <div className="space-y-1.5">
              <Label>Tên chương trình *</Label>
              <Input value={promoForm.name} onChange={(e) => setPromoForm((f) => ({ ...f, name: e.target.value }))} placeholder="VD: Combo mùa tựu trường" maxLength={150} />
            </div>
            <div className="space-y-1.5">
              <Label>Slug *</Label>
              <Input value={promoForm.slug} onChange={(e) => setPromoForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))} placeholder="combo-mua-tuu-truong" maxLength={150} />
            </div>
            <div className="space-y-1.5">
              <Label>Loại chương trình</Label>
              <Select value={promoForm.type} onValueChange={(v) => setPromoForm((f) => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PRODUCT">Khuyến mãi theo sản phẩm</SelectItem>
                  <SelectItem value="CATEGORY">Khuyến mãi theo danh mục</SelectItem>
                  <SelectItem value="COMBO">Combo sản phẩm</SelectItem>
                  <SelectItem value="BULK">Mua nhiều giảm giá</SelectItem>
                  <SelectItem value="GIFT">Quà tặng theo giá trị đơn</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Ảnh (URL – upload ở Media rồi dán)</Label>
              <Input value={promoForm.image} onChange={(e) => setPromoForm((f) => ({ ...f, image: e.target.value }))} placeholder="/uploads/banners/..." />
            </div>
            <div className="space-y-1.5">
              <Label>Giảm (%)</Label>
              <Input type="number" min={0} max={100} value={promoForm.discountPercent} onChange={(e) => setPromoForm((f) => ({ ...f, discountPercent: e.target.value }))} placeholder="VD: 10" />
            </div>
            <div className="space-y-1.5">
              <Label>Giảm tiền (₫)</Label>
              <Input type="number" min={0} value={promoForm.discountAmount} onChange={(e) => setPromoForm((f) => ({ ...f, discountAmount: e.target.value }))} placeholder="VD: 20000" />
            </div>
            <div className="space-y-1.5">
              <Label>Giá trị đơn tối thiểu (₫)</Label>
              <Input type="number" min={0} value={promoForm.minOrderValue} onChange={(e) => setPromoForm((f) => ({ ...f, minOrderValue: e.target.value }))} placeholder="VD: 300000 (quà tặng)" />
            </div>
            <div className="space-y-1.5">
              <Label>Số lượng tối thiểu (cho Combo / Mua nhiều)</Label>
              <Input type="number" min={1} value={promoForm.minQuantity} onChange={(e) => setPromoForm((f) => ({ ...f, minQuantity: e.target.value }))} placeholder="VD: 2" />
            </div>
            <div className="space-y-1.5">
              <Label>Bắt đầu</Label>
              <Input type="datetime-local" value={promoForm.startsAt} onChange={(e) => setPromoForm((f) => ({ ...f, startsAt: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Kết thúc</Label>
              <Input type="datetime-local" value={promoForm.endsAt} onChange={(e) => setPromoForm((f) => ({ ...f, endsAt: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Mô tả</Label>
              <Textarea value={promoForm.description} onChange={(e) => setPromoForm((f) => ({ ...f, description: e.target.value }))} rows={2} maxLength={3000} />
            </div>
            {promoForm.type === "GIFT" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Sản phẩm quà tặng</Label>
                <Select value={promoForm.giftProductId} onValueChange={(v) => setPromoForm((f) => ({ ...f, giftProductId: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Không chọn</SelectItem>
                    {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-ink-light">Ghi chú: quà tặng được cửa hàng kèm khi đóng gói đơn đạt giá trị tối thiểu.</p>
              </div>
            )}
            {(promoForm.type === "PRODUCT" || promoForm.type === "COMBO") && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Sản phẩm trong chương trình</Label>
                <MultiPicker options={products} value={promoForm.productIds} onChange={(ids) => setPromoForm((f) => ({ ...f, productIds: ids }))} emptyText="Chưa có sản phẩm" />
              </div>
            )}
            {promoForm.type === "CATEGORY" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Danh mục trong chương trình</Label>
                <MultiPicker options={categories} value={promoForm.categoryIds} onChange={(ids) => setPromoForm((f) => ({ ...f, categoryIds: ids }))} emptyText="Chưa có danh mục" />
              </div>
            )}
            <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3">
              <span className="text-sm font-medium">Kích hoạt</span>
              <Switch checked={promoForm.isActive} onCheckedChange={(v) => setPromoForm((f) => ({ ...f, isActive: v }))} />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3">
              <span className="text-sm font-medium">Nổi bật (ưu tiên hiển thị)</span>
              <Switch checked={promoForm.isFeatured} onCheckedChange={(v) => setPromoForm((f) => ({ ...f, isFeatured: v }))} />
            </label>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setPromoOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} {promoEditId ? "Lưu thay đổi" : "Tạo khuyến mãi"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

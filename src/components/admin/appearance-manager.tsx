"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Loader2, Plus, Save, Trash2 } from "lucide-react";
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

interface Option { id: string; name: string; slug: string }

interface StoreSettingsData {
  name: string; tagline: string; logo: string; favicon: string; primaryColor: string; accentColor: string;
  hotline: string; email: string; address: string; workingHours: string;
  facebook: string; tiktok: string; shopee: string; zalo: string;
  announcement: string; footerText: string; aboutContent: string;
  featuredCategorySlugs: string[]; featuredProductSlugs: string[];
}

interface BannerRow {
  id: string; title: string; subtitle: string | null; imageUrl: string; linkUrl: string | null;
  position: string; sortOrder: number; isActive: boolean;
}

const EMPTY_BANNER = { title: "", subtitle: "", imageUrl: "", linkUrl: "", position: "HOME_HERO", sortOrder: "0", isActive: true };
const PAGE_LABELS: Record<string, string> = {
  "chinh-sach-bao-mat": "Chính sách bảo mật",
  "chinh-sach-doi-tra": "Chính sách đổi trả",
  "chinh-sach-van-chuyen": "Chính sách vận chuyển",
  "chinh-sach-thanh-toan": "Chính sách thanh toán",
};

interface Props {
  canManageContent: boolean;
  canManageSettings: boolean;
}

export function AppearanceManager({ canManageContent, canManageSettings }: Props) {
  const [tab, setTab] = useState("store");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [store, setStore] = useState<StoreSettingsData | null>(null);
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [pages, setPages] = useState<Record<string, { title: string; content: string }>>({});

  const [bannerOpen, setBannerOpen] = useState(false);
  const [bannerEditId, setBannerEditId] = useState<string | null>(null);
  const [bannerForm, setBannerForm] = useState(EMPTY_BANNER);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b, c, p] = await Promise.all([
        fetch("/api/admin/settings", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/banners", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/categories", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/products?limit=100", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      ]);
      if (s.store) setStore(s.store);
      if (s.pages) setPages(s.pages);
      setBanners(b.banners || []);
      setCategories((c.categories || []).map((x: Option) => ({ id: x.id, name: x.name, slug: x.slug })));
      setProducts((p.items || []).map((x: Option) => ({ id: x.id, name: x.name, slug: x.slug })));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function updateStore<K extends keyof StoreSettingsData>(key: K, value: StoreSettingsData[K]) {
    setStore((s) => (s ? { ...s, [key]: value } : s));
  }

  async function saveStoreSection(section: "store" | "pages", data: unknown, label: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, data }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không lưu được");
      toast.success(label);
    } finally {
      setSaving(false);
    }
  }

  function toggleSlug(list: string[], slug: string): string[] {
    return list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug];
  }

  async function uploadAsset(file: File, target: "logo" | "favicon" | "banner") {
    const form = new FormData();
    form.append("kind", "banner");
    form.append("files", file);
    if (target === "banner") setUploadingBanner(true);
    try {
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Upload thất bại");
        return null;
      }
      const url = json.items?.[0]?.url as string;
      if (!url) return null;
      if (target === "logo") updateStore("logo", url);
      else if (target === "favicon") updateStore("favicon", url);
      return url;
    } finally {
      if (target === "banner") setUploadingBanner(false);
    }
  }

  function openBannerCreate() {
    setBannerEditId(null);
    setBannerForm(EMPTY_BANNER);
    setBannerOpen(true);
  }
  function openBannerEdit(b: BannerRow) {
    setBannerEditId(b.id);
    setBannerForm({
      title: b.title, subtitle: b.subtitle || "", imageUrl: b.imageUrl, linkUrl: b.linkUrl || "",
      position: b.position, sortOrder: String(b.sortOrder), isActive: b.isActive,
    });
    setBannerOpen(true);
  }

  async function saveBanner(e: React.FormEvent) {
    e.preventDefault();
    if (!bannerForm.title.trim() || !bannerForm.imageUrl.trim()) return toast.error("Nhập tiêu đề và ảnh banner");
    setSaving(true);
    try {
      const payload = {
        title: bannerForm.title.trim(), subtitle: bannerForm.subtitle.trim(), imageUrl: bannerForm.imageUrl.trim(),
        linkUrl: bannerForm.linkUrl.trim(), position: bannerForm.position, sortOrder: Number(bannerForm.sortOrder) || 0,
        isActive: bannerForm.isActive,
      };
      const res = await fetch(bannerEditId ? `/api/admin/banners/${bannerEditId}` : "/api/admin/banners", {
        method: bannerEditId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không lưu được banner");
      toast.success(json.message || "Đã lưu banner");
      setBannerOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function toggleBanner(b: BannerRow) {
    const res = await fetch(`/api/admin/banners/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: b.title, subtitle: b.subtitle || "", imageUrl: b.imageUrl, linkUrl: b.linkUrl || "", position: b.position, sortOrder: b.sortOrder, isActive: !b.isActive }),
    });
    if (res.ok) { toast.success(!b.isActive ? "Đã bật banner" : "Đã ẩn banner"); load(); }
    else toast.error("Không cập nhật được banner");
  }

  async function deleteBanner(b: BannerRow) {
    if (!confirm(`Xóa banner "${b.title}"?`)) return;
    const res = await fetch(`/api/admin/banners/${b.id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Đã xóa banner"); load(); }
    else toast.error("Không xóa được banner");
  }

  if (loading || !store) {
    return <div className="flex h-64 items-center justify-center text-ink-muted"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang tải...</div>;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Giao diện & nội dung</h1>
        <p className="mt-0.5 text-sm text-ink-muted">Thay đổi logo, banner, màu sắc, thông tin liên hệ, nội dung chính sách… không cần sửa code.</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="store">Thương hiệu & giao diện</TabsTrigger>
          <TabsTrigger value="banners">Banner ({banners.length})</TabsTrigger>
          <TabsTrigger value="pages">Nội dung chính sách</TabsTrigger>
        </TabsList>

        {/* ── Cửa hàng ── */}
        <TabsContent value="store" className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Thương hiệu</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tên thương hiệu *</Label>
                <Input value={store.name} onChange={(e) => updateStore("name", e.target.value)} maxLength={100} />
              </div>
              <div className="space-y-1.5">
                <Label>Tagline</Label>
                <Input value={store.tagline} onChange={(e) => updateStore("tagline", e.target.value)} maxLength={200} />
              </div>
              <div className="space-y-1.5">
                <Label>Logo (URL)</Label>
                <div className="flex gap-2">
                  <Input value={store.logo} onChange={(e) => updateStore("logo", e.target.value)} placeholder="/uploads/banners/..." />
                  <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-cream-300 px-3 text-xs font-medium hover:bg-cream-50">
                    <ImagePlus className="h-4 w-4" /> Upload
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await uploadAsset(f, "logo"); e.target.value = ""; }} />
                  </label>
                </div>
                {store.logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={store.logo} alt="Logo" className="mt-1 h-10 w-auto rounded object-contain" />
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Favicon (URL ảnh vuông nhỏ)</Label>
                <div className="flex gap-2">
                  <Input value={store.favicon} onChange={(e) => updateStore("favicon", e.target.value)} placeholder="/uploads/..." />
                  <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-cream-300 px-3 text-xs font-medium hover:bg-cream-50">
                    <ImagePlus className="h-4 w-4" /> Upload
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await uploadAsset(f, "favicon"); e.target.value = ""; }} />
                  </label>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Màu chính</Label>
                <div className="flex items-center gap-2">
                  <input type="color" value={store.primaryColor} onChange={(e) => updateStore("primaryColor", e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-cream-300" />
                  <Input value={store.primaryColor} onChange={(e) => updateStore("primaryColor", e.target.value)} />
                </div>
                <p className="text-[11px] text-ink-light">Đang lưu cấu hình để tham chiếu thương hiệu (bộ màu giao diện Morandi cố định trong CSS để đảm bảo độ tương phản).</p>
              </div>
              <div className="space-y-1.5">
                <Label>Màu nhấn (accent)</Label>
                <div className="flex items-center gap-2">
                  <input type="color" value={store.accentColor} onChange={(e) => updateStore("accentColor", e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-cream-300" />
                  <Input value={store.accentColor} onChange={(e) => updateStore("accentColor", e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Thông báo khuyến mãi (thanh trên cùng)</Label>
                <Input value={store.announcement} onChange={(e) => updateStore("announcement", e.target.value)} maxLength={300} placeholder="VD: Miễn phí vận chuyển cho đơn từ 299.000₫" />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Liên hệ & mạng xã hội</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Hotline</Label><Input value={store.hotline} onChange={(e) => updateStore("hotline", e.target.value)} maxLength={40} /></div>
              <div className="space-y-1.5"><Label>Email</Label><Input value={store.email} onChange={(e) => updateStore("email", e.target.value)} maxLength={100} /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Địa chỉ</Label><Input value={store.address} onChange={(e) => updateStore("address", e.target.value)} maxLength={200} /></div>
              <div className="space-y-1.5"><Label>Giờ làm việc</Label><Input value={store.workingHours} onChange={(e) => updateStore("workingHours", e.target.value)} maxLength={100} /></div>
              <div className="space-y-1.5"><Label>Facebook</Label><Input value={store.facebook} onChange={(e) => updateStore("facebook", e.target.value)} placeholder="https://facebook.com/..." /></div>
              <div className="space-y-1.5"><Label>TikTok</Label><Input value={store.tiktok} onChange={(e) => updateStore("tiktok", e.target.value)} placeholder="https://tiktok.com/@..." /></div>
              <div className="space-y-1.5"><Label>Shopee</Label><Input value={store.shopee} onChange={(e) => updateStore("shopee", e.target.value)} placeholder="https://shopee.vn/..." /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Zalo</Label><Input value={store.zalo} onChange={(e) => updateStore("zalo", e.target.value)} placeholder="https://zalo.me/..." /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Nội dung footer</Label><Textarea value={store.footerText} onChange={(e) => updateStore("footerText", e.target.value)} rows={2} maxLength={500} /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Nội dung trang Giới thiệu</Label><Textarea value={store.aboutContent} onChange={(e) => updateStore("aboutContent", e.target.value)} rows={5} maxLength={5000} /></div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-1 font-display text-lg font-semibold text-ink">Danh mục & sản phẩm nổi bật</h2>
            <p className="mb-3 text-xs text-ink-muted">Được chọn sẽ hiển thị ở khu vực nổi bật trên trang chủ (bỏ trống = tự động lấy theo cấu hình danh mục/sản phẩm nổi bật).</p>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label className="mb-1.5 block">Danh mục nổi bật</Label>
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-cream-200 p-2">
                  {categories.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-cream-50">
                      <input type="checkbox" checked={store.featuredCategorySlugs.includes(c.slug)} onChange={() => updateStore("featuredCategorySlugs", toggleSlug(store.featuredCategorySlugs, c.slug))} className="h-3.5 w-3.5 accent-[#A98B6F]" />
                      {c.name}
                    </label>
                  ))}
                  {categories.length === 0 && <p className="p-2 text-xs text-ink-light">Chưa có danh mục</p>}
                </div>
              </div>
              <div>
                <Label className="mb-1.5 block">Sản phẩm nổi bật</Label>
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-cream-200 p-2">
                  {products.map((p) => (
                    <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-cream-50">
                      <input type="checkbox" checked={store.featuredProductSlugs.includes(p.slug)} onChange={() => updateStore("featuredProductSlugs", toggleSlug(store.featuredProductSlugs, p.slug))} className="h-3.5 w-3.5 accent-[#A98B6F]" />
                      <span className="line-clamp-1">{p.name}</span>
                    </label>
                  ))}
                  {products.length === 0 && <p className="p-2 text-xs text-ink-light">Chưa có sản phẩm</p>}
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Button disabled={saving || !canManageSettings} onClick={() => saveStoreSection("store", store, "Đã lưu cấu hình giao diện")}>
                {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Lưu cấu hình giao diện
              </Button>
              {!canManageSettings && <span className="text-xs text-ink-light">Bạn không có quyền lưu cài đặt (cần quyền Cài đặt hệ thống).</span>}
            </div>
          </Card>
        </TabsContent>

        {/* ── Banners ── */}
        <TabsContent value="banners" className="space-y-3">
          <div className="flex justify-end">
            <Button size="sm" onClick={openBannerCreate} disabled={!canManageContent}><Plus className="mr-1 h-4 w-4" /> Thêm banner</Button>
          </div>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Banner</TableHead>
                  <TableHead>Vị trí</TableHead>
                  <TableHead className="hidden md:table-cell">Liên kết</TableHead>
                  <TableHead>Thứ tự</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {banners.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-ink-muted">Chưa có banner nào. Thêm banner để hiển thị ở đầu trang chủ.</TableCell></TableRow>
                ) : (
                  banners.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={b.imageUrl} alt={b.title} className="h-12 w-20 rounded-lg object-cover" loading="lazy" />
                          <div>
                            <p className="text-sm font-medium text-ink">{b.title}</p>
                            <p className="line-clamp-1 max-w-[240px] text-[11px] text-ink-muted">{b.subtitle}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-ink-muted">
                        {b.position === "HOME_HERO" ? "Hero trang chủ" : b.position === "HOME_MIDDLE" ? "Giữa trang chủ" : b.position === "HOME_BOTTOM" ? "Cuối trang chủ" : "Danh mục"}
                      </TableCell>
                      <TableCell className="hidden text-xs text-ink-muted md:table-cell">{b.linkUrl || "—"}</TableCell>
                      <TableCell className="text-xs">{b.sortOrder}</TableCell>
                      <TableCell>
                        <span className={b.isActive ? "rounded-full bg-sage-100 px-2 py-0.5 text-[11px] text-sage-700" : "rounded-full bg-stone-200 px-2 py-0.5 text-[11px] text-stone-600"}>{b.isActive ? "Đang hiển thị" : "Đang ẩn"}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" className="text-xs" onClick={() => openBannerEdit(b)}>Sửa</Button>
                          <Button size="sm" variant="ghost" className="text-xs" onClick={() => toggleBanner(b)}>{b.isActive ? "Ẩn" : "Bật"}</Button>
                          <Button size="icon-sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => deleteBanner(b)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* ── Pages ── */}
        <TabsContent value="pages" className="space-y-4">
          {Object.keys(PAGE_LABELS).map((slug) => {
            const page = pages[slug] || { title: PAGE_LABELS[slug], content: "" };
            return (
              <Card key={slug} className="p-5">
                <h2 className="mb-3 font-display text-lg font-semibold text-ink">{PAGE_LABELS[slug]}</h2>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Tiêu đề trang</Label>
                    <Input value={page.title} onChange={(e) => setPages((p) => ({ ...p, [slug]: { ...page, title: e.target.value } }))} maxLength={200} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nội dung (HTML: h2, p, ul, li, strong...)</Label>
                    <Textarea value={page.content} onChange={(e) => setPages((p) => ({ ...p, [slug]: { ...page, content: e.target.value } }))} rows={7} className="font-mono text-xs" maxLength={50000} />
                  </div>
                </div>
              </Card>
            );
          })}
          <Button disabled={saving || !canManageSettings} onClick={() => saveStoreSection("pages", pages, "Đã lưu nội dung chính sách")}>
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Lưu nội dung chính sách
          </Button>
        </TabsContent>
      </Tabs>

      {/* Dialog Banner */}
      <Dialog open={bannerOpen} onOpenChange={setBannerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{bannerEditId ? "Sửa banner" : "Thêm banner"}</DialogTitle>
            <DialogDescription>Ảnh banner nên có tỉ lệ 21:9 hoặc 16:9, dung lượng sau tối ưu &lt; 2MB.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveBanner} className="space-y-3.5" noValidate>
            <div className="space-y-1.5">
              <Label>Tiêu đề *</Label>
              <Input value={bannerForm.title} onChange={(e) => setBannerForm((f) => ({ ...f, title: e.target.value }))} maxLength={150} placeholder="VD: Bộ sưu tập Pastel 2026" />
            </div>
            <div className="space-y-1.5">
              <Label>Mô tả ngắn</Label>
              <Input value={bannerForm.subtitle} onChange={(e) => setBannerForm((f) => ({ ...f, subtitle: e.target.value }))} maxLength={300} />
            </div>
            <div className="space-y-1.5">
              <Label>Ảnh banner *</Label>
              <div className="flex gap-2">
                <Input value={bannerForm.imageUrl} onChange={(e) => setBannerForm((f) => ({ ...f, imageUrl: e.target.value }))} placeholder="URL ảnh hoặc upload bên phải" />
                <label className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-cream-300 px-3 text-xs font-medium hover:bg-cream-50">
                  {uploadingBanner ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Upload
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const url = await uploadAsset(f, "banner");
                      if (url) setBannerForm((prev) => ({ ...prev, imageUrl: url }));
                    }
                    e.target.value = "";
                  }} />
                </label>
              </div>
              {bannerForm.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={bannerForm.imageUrl} alt="Xem trước banner" className="mt-1 h-24 w-full rounded-xl object-cover" />
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Liên kết khi bấm vào banner</Label>
              <Input value={bannerForm.linkUrl} onChange={(e) => setBannerForm((f) => ({ ...f, linkUrl: e.target.value }))} placeholder="/san-pham hoặc /danh-muc/so-tay" maxLength={500} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Vị trí</Label>
                <Select value={bannerForm.position} onValueChange={(v) => setBannerForm((f) => ({ ...f, position: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HOME_HERO">Hero trang chủ</SelectItem>
                    <SelectItem value="HOME_MIDDLE">Giữa trang chủ</SelectItem>
                    <SelectItem value="HOME_BOTTOM">Cuối trang chủ</SelectItem>
                    <SelectItem value="CATEGORY">Danh mục</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Thứ tự</Label>
                <Input type="number" min={0} value={bannerForm.sortOrder} onChange={(e) => setBannerForm((f) => ({ ...f, sortOrder: e.target.value }))} />
              </div>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3">
              <span className="text-sm font-medium">Hiển thị banner</span>
              <Switch checked={bannerForm.isActive} onCheckedChange={(v) => setBannerForm((f) => ({ ...f, isActive: v }))} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBannerOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} {bannerEditId ? "Lưu thay đổi" : "Tạo banner"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

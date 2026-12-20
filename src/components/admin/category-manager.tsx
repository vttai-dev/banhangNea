"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/controls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  parentId: string | null;
  sortOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  _count?: { products: number };
}

const EMPTY = {
  name: "", slug: "", description: "", image: "", parentId: "none", sortOrder: "0",
  isFeatured: false, isActive: true, seoTitle: "", seoDescription: "",
};

function slugifyVi(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-");
}

export function CategoryManager({ canManage }: { canManage: boolean }) {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setCategories(json.categories || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY);
    setSlugTouched(false);
    setShowForm(true);
  }

  function openEdit(c: CategoryRow) {
    setEditingId(c.id);
    setForm({
      name: c.name, slug: c.slug, description: c.description || "", image: c.image || "",
      parentId: c.parentId || "none", sortOrder: String(c.sortOrder), isFeatured: c.isFeatured,
      isActive: c.isActive, seoTitle: c.seoTitle || "", seoDescription: c.seoDescription || "",
    });
    setSlugTouched(true);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast.error("Tên danh mục tối thiểu 2 ký tự");
    if (!/^[a-z0-9-]+$/.test(form.slug)) return toast.error("Slug chỉ gồm chữ thường không dấu, số, gạch ngang");
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(), slug: form.slug.trim(), description: form.description,
        image: form.image.trim(), parentId: form.parentId === "none" ? null : form.parentId,
        sortOrder: Number(form.sortOrder) || 0, isFeatured: form.isFeatured, isActive: form.isActive,
        seoTitle: form.seoTitle, seoDescription: form.seoDescription,
      };
      const res = await fetch(editingId ? `/api/admin/categories/${editingId}` : "/api/admin/categories", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không lưu được danh mục");
      toast.success(json.message || "Đã lưu danh mục");
      setShowForm(false);
      setEditingId(null);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: CategoryRow) {
    const res = await fetch(`/api/admin/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...c, isActive: !c.isActive, description: c.description || "", image: c.image || "", seoTitle: c.seoTitle || "", seoDescription: c.seoDescription || "" }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error || "Không cập nhật được");
    toast.success(c.isActive ? "Đã ẩn danh mục" : "Đã hiển thị danh mục");
    load();
  }

  async function remove(c: CategoryRow) {
    if (!confirm(`Xóa danh mục "${c.name}"?`)) return;
    const res = await fetch(`/api/admin/categories/${c.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error || "Không xóa được danh mục");
    toast.success("Đã xóa danh mục");
    load();
  }

  const parents = categories.filter((c) => !c.parentId && c.id !== editingId);
  const parentName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "—";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Quản lý danh mục</h1>
          <p className="mt-0.5 text-sm text-ink-muted">{categories.length} danh mục · danh mục nổi bật hiển thị trên trang chủ.</p>
        </div>
        {canManage && (
          <Button size="sm" onClick={openCreate}><Plus className="mr-1 h-4 w-4" /> Thêm danh mục</Button>
        )}
      </div>

      {showForm && canManage && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">{editingId ? "Sửa danh mục" : "Thêm danh mục mới"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="rounded-full p-1.5 hover:bg-cream-100" aria-label="Đóng"><X className="h-4 w-4" /></button>
          </div>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <div className="space-y-1.5">
              <Label>Tên danh mục *</Label>
              <Input value={form.name} onChange={(e) => {
                const name = e.target.value;
                setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : slugifyVi(name) }));
              }} placeholder="VD: Sổ tay & Planner" maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <Label>Slug *</Label>
              <Input value={form.slug} onChange={(e) => { setSlugTouched(true); setForm((f) => ({ ...f, slug: e.target.value.toLowerCase() })); }} placeholder="so-tay-planner" />
            </div>
            <div className="space-y-1.5">
              <Label>Danh mục cha</Label>
              <Select value={form.parentId} onValueChange={(v) => setForm((f) => ({ ...f, parentId: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Không có (danh mục gốc)</SelectItem>
                  {parents.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Thứ tự hiển thị</Label>
              <Input type="number" min={0} value={form.sortOrder} onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Mô tả</Label>
              <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} maxLength={1000} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Ảnh đại diện (URL – upload ở Thư viện Media rồi dán URL)</Label>
              <Input value={form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} placeholder="/uploads/banners/..." />
            </div>
            <div className="space-y-1.5">
              <Label>SEO Title</Label>
              <Input value={form.seoTitle} onChange={(e) => setForm((f) => ({ ...f, seoTitle: e.target.value }))} maxLength={160} />
            </div>
            <div className="space-y-1.5">
              <Label>SEO Description</Label>
              <Input value={form.seoDescription} onChange={(e) => setForm((f) => ({ ...f, seoDescription: e.target.value }))} maxLength={300} />
            </div>
            <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3">
              <span className="text-sm font-medium">Danh mục nổi bật (trang chủ)</span>
              <Switch checked={form.isFeatured} onCheckedChange={(v) => setForm((f) => ({ ...f, isFeatured: v }))} />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-cream-200 p-3">
              <span className="text-sm font-medium">Đang hiển thị</span>
              <Switch checked={form.isActive} onCheckedChange={(v) => setForm((f) => ({ ...f, isActive: v }))} />
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} {editingId ? "Lưu thay đổi" : "Tạo danh mục"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Hủy</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên</TableHead>
              <TableHead className="hidden md:table-cell">Slug</TableHead>
              <TableHead className="hidden sm:table-cell">Danh mục cha</TableHead>
              <TableHead>Sản phẩm</TableHead>
              <TableHead>Nổi bật</TableHead>
              <TableHead>Trạng thái</TableHead>
              {canManage && <TableHead className="text-right">Thao tác</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
            ) : categories.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-ink-muted">Chưa có danh mục nào.</TableCell></TableRow>
            ) : (
              categories.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium text-ink">{c.name}</TableCell>
                  <TableCell className="hidden font-mono text-xs text-ink-muted md:table-cell">{c.slug}</TableCell>
                  <TableCell className="hidden text-xs text-ink-muted sm:table-cell">{parentName(c.parentId)}</TableCell>
                  <TableCell className="text-sm">{c._count?.products ?? 0}</TableCell>
                  <TableCell className="text-xs">{c.isFeatured ? "⭐ Có" : "—"}</TableCell>
                  <TableCell>
                    <span className={c.isActive ? "rounded-full bg-sage-100 px-2 py-0.5 text-[11px] text-sage-700" : "rounded-full bg-stone-200 px-2 py-0.5 text-[11px] text-stone-600"}>
                      {c.isActive ? "Hiển thị" : "Đang ẩn"}
                    </span>
                  </TableCell>
                  {canManage && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" title="Sửa" onClick={() => openEdit(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" className="text-xs" onClick={() => toggleActive(c)}>{c.isActive ? "Ẩn" : "Hiện"}</Button>
                        <Button size="icon-sm" variant="ghost" className="text-red-600 hover:bg-red-50" title="Xóa" onClick={() => remove(c)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

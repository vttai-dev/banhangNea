"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Download,
  ImageOff,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/controls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatVND, productStatusLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ListProduct {
  id: string;
  name: string;
  sku: string;
  slug: string;
  price: string;
  salePrice: string | null;
  status: string;
  isFeatured: boolean;
  updatedAt: string;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
  images: { url: string; thumbUrl: string | null }[];
  variants: { id: string; price: string; salePrice: string | null; inventory: { quantity: number; reserved: number } | null }[];
}

const STATUS_TONE: Record<string, "success" | "warning" | "secondary" | "danger" | "outline"> = {
  ACTIVE: "success",
  DRAFT: "outline",
  SCHEDULED: "warning",
  OUT_OF_STOCK: "warning",
  DISCONTINUED: "danger",
};

export function ProductList({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState<ListProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<"price_percent" | "price_set" | "stock_set" | "stock_add">("price_percent");
  const [bulkValue, setBulkValue] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (params: { page: number; q: string; status: string; categoryId: string }) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ page: String(params.page), limit: "20" });
      if (params.q.trim()) sp.set("q", params.q.trim());
      if (params.status !== "all") sp.set("status", params.status);
      if (params.categoryId !== "all") sp.set("categoryId", params.categoryId);
      const res = await fetch(`/api/admin/products?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không tải được danh sách sản phẩm");
        return;
      }
      setItems(json.items || []);
      setTotal(json.total || 0);
      setPages(json.pages || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((r) => (r.ok ? r.json() : { categories: [] }))
      .then((json) => setCategories((json.categories || []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name }))))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load({ page, q, status, categoryId });
  }, [page, status, categoryId, load]);

  function onSearchChange(value: string) {
    setQ(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
      load({ page: 1, q: value, status, categoryId });
    }, 350);
  }

  function toggleSelect(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(items.map((p) => p.id)) : new Set());
  }

  async function duplicate(product: ListProduct) {
    const res = await fetch(`/api/admin/products/${product.id}/duplicate`, { method: "POST" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error || "Không nhân bản được sản phẩm");
      return;
    }
    toast.success(json.message || "Đã nhân bản sản phẩm");
    load({ page, q, status, categoryId });
  }

  async function remove(product: ListProduct) {
    if (!confirm(`Xóa sản phẩm "${product.name}"? Hành động này không thể hoàn tác.`)) return;
    const res = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error || "Không xóa được sản phẩm");
      return;
    }
    toast.success("Đã xóa sản phẩm");
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(product.id);
      return next;
    });
    load({ page, q, status, categoryId });
  }

  async function runBulk() {
    const value = Number(bulkValue);
    if (!isFinite(value)) {
      toast.error("Vui lòng nhập giá trị số hợp lệ");
      return;
    }
    const variantIds = items
      .filter((p) => selected.has(p.id))
      .flatMap((p) => p.variants.map((v) => v.id));
    if (variantIds.length === 0) {
      toast.error("Sản phẩm được chọn không có biến thể nào");
      return;
    }
    setBulkLoading(true);
    try {
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantIds, mode: bulkMode, value }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không cập nhật được");
        return;
      }
      toast.success(json.message || "Đã cập nhật hàng loạt");
      if (json.errors?.length) json.errors.slice(0, 3).forEach((e: string) => toast.warning(e));
      setBulkOpen(false);
      setBulkValue("");
      load({ page, q, status, categoryId });
    } finally {
      setBulkLoading(false);
    }
  }

  async function importCsv(file: File) {
    setImporting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/products/import", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Import thất bại");
        return;
      }
      toast.success(`Import xong: ${json.created} thành công, ${json.failed} lỗi`);
      if (json.errors?.length) json.errors.slice(0, 5).forEach((e: string) => toast.warning(e));
      load({ page: 1, q, status, categoryId });
    } finally {
      setImporting(false);
      if (importRef.current) importRef.current.value = "";
    }
  }

  const selectedInventories = items.filter((p) => selected.has(p.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Quản lý sản phẩm</h1>
          <p className="mt-0.5 text-sm text-ink-muted">Tổng {total} sản phẩm · giá nhập chỉ hiển thị cho người có quyền.</p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importCsv(f);
              }}
            />
            <Button variant="outline" size="sm" onClick={() => importRef.current?.click()} disabled={importing}>
              {importing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />} Import CSV
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href="/api/admin/products/export" download><Download className="mr-1 h-4 w-4" /> Export CSV</a>
            </Button>
            <Button asChild size="sm">
              <Link href="/admin/san-pham/new"><Plus className="mr-1 h-4 w-4" /> Thêm sản phẩm</Link>
            </Button>
          </div>
        )}
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
            <Input value={q} onChange={(e) => onSearchChange(e.target.value)} placeholder="Tìm theo tên, SKU..." className="pl-9" />
          </div>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              {["ACTIVE", "DRAFT", "SCHEDULED", "OUT_OF_STOCK", "DISCONTINUED"].map((s) => (
                <SelectItem key={s} value={s}>{productStatusLabel(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryId} onValueChange={(v) => { setCategoryId(v); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả danh mục</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {canManage && selected.size > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm">
            <span className="font-medium text-brand-800">Đã chọn {selected.size} sản phẩm</span>
            <Button size="sm" variant="outline" onClick={() => setBulkOpen(true)}>
              <Wand2 className="mr-1 h-3.5 w-3.5" /> Chỉnh giá / tồn kho hàng loạt
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Bỏ chọn</Button>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {canManage && (
                <TableHead className="w-8">
                  <Checkbox
                    checked={items.length > 0 && items.every((p) => selected.has(p.id))}
                    onCheckedChange={(v) => toggleAll(v === true)}
                    aria-label="Chọn tất cả"
                  />
                </TableHead>
              )}
              <TableHead>Sản phẩm</TableHead>
              <TableHead className="hidden md:table-cell">Danh mục</TableHead>
              <TableHead>Giá bán</TableHead>
              <TableHead className="hidden sm:table-cell">Tồn kho</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-ink-muted">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-ink-muted">
                  Không có sản phẩm nào phù hợp.
                </TableCell>
              </TableRow>
            ) : (
              items.map((p) => {
                const price = Number(p.salePrice ?? p.price);
                const stock = p.variants.reduce((s, v) => s + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)), 0);
                const totalStock = p.variants.reduce((s, v) => s + (v.inventory?.quantity ?? 0), 0);
                return (
                  <TableRow key={p.id}>
                    {canManage && (
                      <TableCell>
                        <Checkbox checked={selected.has(p.id)} onCheckedChange={(v) => toggleSelect(p.id, v === true)} aria-label={`Chọn ${p.name}`} />
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                          {p.images[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.images[0].thumbUrl || p.images[0].url} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-brand-300"><ImageOff className="h-4 w-4" /></span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="line-clamp-1 max-w-[260px] text-sm font-medium text-ink">{p.name}</p>
                          <p className="text-[11px] text-ink-muted">SKU {p.sku} · {p.variants.length} biến thể</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-xs text-ink-muted md:table-cell">{p.category.name}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm font-medium text-ink">
                      {formatVND(price)}
                      {p.salePrice && <span className="block text-[11px] font-normal text-ink-light line-through">{formatVND(p.price)}</span>}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <span className={cn("text-sm font-medium", stock <= 0 ? "text-red-600" : stock <= 5 ? "text-amber-700" : "text-ink")}>
                        {stock <= 0 ? "Hết hàng" : stock}
                      </span>
                      <span className="block text-[11px] text-ink-light">Tổng: {totalStock}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_TONE[p.status] ?? "outline"}>{productStatusLabel(p.status)}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {canManage ? (
                          <>
                            <Button asChild size="icon-sm" variant="ghost" title="Sửa">
                              <Link href={`/admin/san-pham/${p.id}`}><Pencil className="h-3.5 w-3.5" /></Link>
                            </Button>
                            <Button size="icon-sm" variant="ghost" title="Nhân bản" onClick={() => duplicate(p)}>
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="icon-sm" variant="ghost" className="text-red-600 hover:bg-red-50" title="Xóa" onClick={() => remove(p)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ) : (
                          <Button asChild size="icon-sm" variant="ghost" title="Xem">
                            <Link href={`/admin/san-pham/${p.id}`}><Pencil className="h-3.5 w-3.5" /></Link>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Trang trước</Button>
          <span className="text-xs text-ink-muted">Trang {page}/{pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Trang sau →</Button>
        </div>
      )}

      {/* Dialog chỉnh hàng loạt */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chỉnh giá / tồn kho hàng loạt</DialogTitle>
            <DialogDescription>
              Áp dụng cho {selectedInventories.reduce((s, p) => s + p.variants.length, 0)} biến thể thuộc {selected.size} sản phẩm đang chọn.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Hành động</Label>
              <Select value={bulkMode} onValueChange={(v) => setBulkMode(v as typeof bulkMode)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="price_percent">Tăng/giảm giá theo %</SelectItem>
                  <SelectItem value="price_set">Đặt giá bán cố định</SelectItem>
                  <SelectItem value="stock_add">Nhập thêm / xuất bớt tồn kho</SelectItem>
                  <SelectItem value="stock_set">Đặt tồn kho cố định</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Giá trị</Label>
              <Input
                type="number"
                value={bulkValue}
                onChange={(e) => setBulkValue(e.target.value)}
                placeholder={
                  bulkMode === "price_percent" ? "VD: 10 (tăng 10%), -5 (giảm 5%)" : bulkMode === "price_set" ? "VD: 45000" : bulkMode === "stock_add" ? "VD: 20 (nhập thêm 20)" : "VD: 100"
                }
              />
              <p className="text-[11px] text-ink-light">
                {bulkMode === "price_percent" && "Giá mới làm tròn đến 1.000₫; giá khuyến mãi không cao hơn giá mới sẽ được gỡ."}
                {bulkMode === "price_set" && "Giá khuyến mãi cũ sẽ được gỡ khỏi các biến thể."}
                {bulkMode === "stock_add" && "Không cho phép tồn kho thấp hơn số đang giữ cho đơn hàng."}
                {bulkMode === "stock_set" && "Không cho phép thấp hơn số đang giữ cho đơn hàng."}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>Hủy</Button>
            <Button onClick={runBulk} disabled={bulkLoading}>
              {bulkLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Áp dụng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tránh unused router cảnh báo */}
      <span className="hidden">{typeof router === "object" ? "" : ""}</span>
    </div>
  );
}

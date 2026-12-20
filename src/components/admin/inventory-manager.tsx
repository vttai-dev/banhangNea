"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, History, Loader2, Search, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

interface StockRow {
  variantId: string;
  variantSku: string;
  variantName: string;
  productId: string;
  productName: string;
  productSku: string;
  productStatus: string;
  quantity: number;
  reserved: number;
  available: number;
  lowStockThreshold: number;
  isLow: boolean;
  updatedAt: string;
}

interface TxnRow {
  id: string;
  type: string;
  quantity: number;
  beforeQty: number;
  afterQty: number;
  note: string | null;
  createdAt: string;
  variant: { sku: string; name: string; product: { name: string } };
  createdBy: { name: string } | null;
  order: { code: string } | null;
}

const TXN_LABEL: Record<string, string> = {
  IMPORT: "Nhập kho", EXPORT: "Xuất kho", RESERVE: "Giữ chỗ đơn", RELEASE: "Hoàn giữ chỗ",
  SALE: "Xuất bán", RETURN: "Nhập hoàn", ADJUST: "Điều chỉnh", STOCKTAKE: "Kiểm kê",
};

export function InventoryManager({ canManage }: { canManage: boolean }) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState("stock");
  const [lowOnly, setLowOnly] = useState(searchParams.get("low") === "1");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<StockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [txns, setTxns] = useState<TxnRow[]>([]);
  const [txnLoading, setTxnLoading] = useState(false);
  const [txnPage, setTxnPage] = useState(1);
  const [txnPages, setTxnPages] = useState(0);
  const [adjustRow, setAdjustRow] = useState<StockRow | null>(null);
  const [adjustType, setAdjustType] = useState<"IMPORT" | "EXPORT" | "ADJUST" | "STOCKTAKE">("IMPORT");
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [saving, setSaving] = useState(false);

  const loadStock = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (lowOnly) sp.set("low", "1");
      if (q.trim()) sp.set("q", q.trim());
      const res = await fetch(`/api/admin/inventory?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(json.error || "Không tải được tồn kho");
      else setRows(json.items || []);
    } finally {
      setLoading(false);
    }
  }, [lowOnly, q]);

  const loadTxns = useCallback(async (page: number) => {
    setTxnLoading(true);
    try {
      const res = await fetch(`/api/admin/inventory/transactions?page=${page}&limit=25`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setTxns(json.items || []);
        setTxnPages(json.pages || 0);
      }
    } finally {
      setTxnLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(loadStock, 250);
    return () => clearTimeout(t);
  }, [loadStock]);

  useEffect(() => {
    if (tab === "history") loadTxns(txnPage);
  }, [tab, txnPage, loadTxns]);

  function openAdjust(row: StockRow) {
    setAdjustRow(row);
    setAdjustType("IMPORT");
    setAdjustQty("");
    setAdjustNote("");
  }

  async function submitAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustRow) return;
    const qty = Number(adjustQty);
    if (!isFinite(qty) || qty === 0) return toast.error("Nhập số lượng hợp lệ (khác 0)");
    if ((adjustType === "IMPORT" || adjustType === "EXPORT") && qty <= 0) return toast.error("Số lượng nhập/xuất phải lớn hơn 0");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: adjustRow.variantId, type: adjustType, quantity: qty, note: adjustNote.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không cập nhật được kho");
      toast.success(json.message || "Đã cập nhật kho");
      setAdjustRow(null);
      loadStock();
      if (tab === "history") loadTxns(1);
    } finally {
      setSaving(false);
    }
  }

  const totalStock = rows.reduce((s, r) => s + r.quantity, 0);
  const totalReserved = rows.reduce((s, r) => s + r.reserved, 0);
  const lowCount = rows.filter((r) => r.isLow).length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Quản lý kho</h1>
        <p className="mt-0.5 text-sm text-ink-muted">
          Tồn thực: <b>{formatNumber(totalStock)}</b> · Đang giữ cho đơn: <b>{formatNumber(totalReserved)}</b> · SKU sắp hết: <b className={lowCount > 0 ? "text-amber-700" : ""}>{lowCount}</b>
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="stock">Tồn kho theo SKU</TabsTrigger>
          <TabsTrigger value="history"><History className="mr-1 h-3.5 w-3.5" /> Lịch sử kho</TabsTrigger>
        </TabsList>

        <TabsContent value="stock" className="space-y-3">
          <Card className="p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm SKU, tên sản phẩm..." className="pl-9" />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} className="h-4 w-4 accent-[#A98B6F]" />
                Chỉ SKU sắp hết hàng / hết hàng
              </label>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU biến thể</TableHead>
                  <TableHead>Sản phẩm / phân loại</TableHead>
                  <TableHead className="text-right">Tồn thực</TableHead>
                  <TableHead className="text-right">Đang giữ</TableHead>
                  <TableHead className="text-right">Khả dụng</TableHead>
                  <TableHead className="hidden md:table-cell">Cập nhật</TableHead>
                  {canManage && <TableHead className="text-right">Thao tác</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-ink-muted">Không có SKU nào.</TableCell></TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.variantId}>
                      <TableCell className="font-mono text-xs font-medium text-ink">{r.variantSku}</TableCell>
                      <TableCell>
                        <Link href={`/admin/san-pham/${r.productId}`} className="line-clamp-1 text-sm font-medium text-ink hover:text-brand-700">{r.productName}</Link>
                        <p className="text-[11px] text-ink-muted">{r.variantName}</p>
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium">{r.quantity}</TableCell>
                      <TableCell className="text-right text-sm text-ink-muted">{r.reserved}</TableCell>
                      <TableCell className={cn("text-right text-sm font-semibold", r.available <= 0 ? "text-red-600" : r.available <= r.lowStockThreshold ? "text-amber-700" : "text-sage-700")}>
                        {r.available <= 0 ? "Hết" : r.available}
                        {r.available > 0 && r.available <= r.lowStockThreshold && <span className="ml-1 text-[10px] font-normal">(ngưỡng {r.lowStockThreshold})</span>}
                      </TableCell>
                      <TableCell className="hidden text-[11px] text-ink-light md:table-cell">{formatDateTime(r.updatedAt)}</TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => openAdjust(r)}>
                            <SlidersHorizontal className="mr-1 h-3.5 w-3.5" /> Nhập / xuất / kiểm kê
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Thay đổi</TableHead>
                  <TableHead className="text-right">Trước → Sau</TableHead>
                  <TableHead className="hidden lg:table-cell">Ghi chú / người thực hiện</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {txnLoading ? (
                  <TableRow><TableCell colSpan={6} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
                ) : txns.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-ink-muted">Chưa có lịch sử kho.</TableCell></TableRow>
                ) : (
                  txns.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="whitespace-nowrap text-xs text-ink-muted">{formatDateTime(t.createdAt)}</TableCell>
                      <TableCell>
                        <span className={cn(
                          "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium",
                          t.type === "IMPORT" || t.type === "RETURN" || t.type === "RELEASE" ? "bg-sage-100 text-sage-700"
                            : t.type === "SALE" || t.type === "EXPORT" || t.type === "RESERVE" ? "bg-amber-100 text-amber-800"
                              : "bg-cream-200 text-brand-800"
                        )}>
                          {TXN_LABEL[t.type] || t.type}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="block font-mono font-medium text-ink">{t.variant.sku}</span>
                        <span className="block text-[11px] text-ink-muted">{t.variant.product.name}</span>
                      </TableCell>
                      <TableCell className={cn("text-right text-sm font-semibold", t.quantity > 0 ? "text-sage-700" : "text-red-600")}>
                        {t.quantity > 0 ? `+${t.quantity}` : t.quantity}
                      </TableCell>
                      <TableCell className="text-right text-xs text-ink-muted">{t.beforeQty} → {t.afterQty}</TableCell>
                      <TableCell className="hidden max-w-[280px] text-[11px] text-ink-muted lg:table-cell">
                        <p className="line-clamp-2">{t.note}{t.order ? ` · Đơn ${t.order.code}` : ""}</p>
                        {t.createdBy && <p className="text-ink-light">{t.createdBy.name}</p>}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
          {txnPages > 1 && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={txnPage <= 1} onClick={() => setTxnPage((p) => p - 1)}>← Trước</Button>
              <span className="text-xs text-ink-muted">Trang {txnPage}/{txnPages}</span>
              <Button variant="outline" size="sm" disabled={txnPage >= txnPages} onClick={() => setTxnPage((p) => p + 1)}>Sau →</Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={!!adjustRow} onOpenChange={(open) => !open && setAdjustRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Điều chỉnh kho</DialogTitle>
            <DialogDescription>
              {adjustRow ? `${adjustRow.productName} – ${adjustRow.variantName} (${adjustRow.variantSku}) · Tồn hiện tại: ${adjustRow.quantity}, đang giữ: ${adjustRow.reserved}` : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitAdjust} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "IMPORT", label: "Nhập kho", icon: ArrowDownToLine, desc: "Cộng thêm tồn" },
                { value: "EXPORT", label: "Xuất kho", icon: ArrowUpFromLine, desc: "Trừ tồn (không âm)" },
                { value: "ADJUST", label: "Điều chỉnh ±", icon: SlidersHorizontal, desc: "Cộng/trừ theo delta" },
                { value: "STOCKTAKE", label: "Kiểm kê", icon: ClipboardCheck, desc: "Đặt tồn = số đếm" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAdjustType(opt.value as typeof adjustType)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition",
                    adjustType === opt.value ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200" : "border-cream-300 hover:border-brand-300"
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm font-medium text-ink"><opt.icon className="h-4 w-4 text-brand-500" /> {opt.label}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-muted">{opt.desc}</span>
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label>{adjustType === "STOCKTAKE" ? "Số lượng đếm thực tế" : adjustType === "ADJUST" ? "Số lượng điều chỉnh (dương = cộng, âm = trừ)" : "Số lượng"}</Label>
              <Input type="number" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} placeholder={adjustType === "STOCKTAKE" ? "VD: 50" : adjustType === "ADJUST" ? "VD: -3 hoặc 10" : "VD: 20"} />
            </div>
            <div className="space-y-1.5">
              <Label>Ghi chú (không bắt buộc)</Label>
              <Input value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)} placeholder="VD: Nhập hàng từ nhà cung cấp / Kiểm kê cuối tháng" maxLength={300} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdjustRow(null)}>Hủy</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Xác nhận</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

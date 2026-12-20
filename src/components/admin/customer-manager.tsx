"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Save, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDateTime, formatVND, orderStatusLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  totalSpent: string;
  orderCount: number;
  notes: string | null;
  createdAt: string;
}

interface CustomerDetail extends CustomerRow {
  orders: { id: string; code: string; status: string; paymentStatus: string; total: string; createdAt: string }[];
  addresses: { id: string; fullName: string; phone: string; province: string; district: string; ward: string; addressLine: string; isDefault: boolean }[];
  user?: { email: string } | null;
}

export function CustomerManager({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/customers${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setItems(json.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(q), 300);
    return () => clearTimeout(t);
  }, [q, load]);

  async function openDetail(id: string) {
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await fetch(`/api/admin/customers/${id}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không tải được khách hàng");
        return;
      }
      setDetail(json.customer);
      setNotes(json.customer.notes || "");
    } finally {
      setDetailLoading(false);
    }
  }

  async function saveNotes() {
    if (!detail) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customers/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không lưu được ghi chú");
      toast.success(json.message || "Đã lưu ghi chú");
      setDetail((d) => (d ? { ...d, notes } : d));
      load(q);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Quản lý khách hàng</h1>
        <p className="mt-0.5 text-sm text-ink-muted">{items.length} khách hàng · tổng chi tiêu được cộng khi đơn được xác nhận thanh toán.</p>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên, SĐT, email..." className="pl-9" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Khách hàng</TableHead>
              <TableHead>Liên hệ</TableHead>
              <TableHead className="text-right">Số đơn</TableHead>
              <TableHead className="text-right">Tổng chi tiêu</TableHead>
              <TableHead className="hidden md:table-cell">Ngày tham gia</TableHead>
              <TableHead className="text-right">Chi tiết</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
            ) : items.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-ink-muted">Không có khách hàng nào.</TableCell></TableRow>
            ) : (
              items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cream-200 text-xs font-semibold text-brand-700">{c.name.charAt(0).toUpperCase()}</span>
                      <div>
                        <p className="text-sm font-medium text-ink">{c.name}</p>
                        {c.notes && <p className="max-w-[200px] truncate text-[11px] text-ink-light">📝 {c.notes}</p>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-ink-muted">
                    <p>{c.phone}</p>
                    <p>{c.email || "—"}</p>
                  </TableCell>
                  <TableCell className="text-right text-sm font-medium">{c.orderCount}</TableCell>
                  <TableCell className="text-right text-sm font-semibold text-brand-700">{formatVND(c.totalSpent)}</TableCell>
                  <TableCell className="hidden text-xs text-ink-muted md:table-cell">{formatDate(c.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => openDetail(c.id)}>Xem lịch sử</Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={!!detail || detailLoading} onOpenChange={(o) => { if (!o) { setDetail(null); setDetailLoading(false); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-brand-500" /> {detail?.name || "Đang tải..."}</DialogTitle>
          </DialogHeader>
          {detailLoading || !detail ? (
            <div className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-cream-50 p-3 text-xs sm:grid-cols-4">
                <div><p className="text-ink-light">Điện thoại</p><p className="font-medium text-ink">{detail.phone}</p></div>
                <div><p className="text-ink-light">Email</p><p className="truncate font-medium text-ink">{detail.email || "—"}</p></div>
                <div><p className="text-ink-light">Số đơn</p><p className="font-medium text-ink">{detail.orderCount}</p></div>
                <div><p className="text-ink-light">Tổng chi tiêu</p><p className="font-medium text-brand-700">{formatVND(detail.totalSpent)}</p></div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Lịch sử mua hàng</p>
                {detail.orders.length === 0 ? (
                  <p className="text-xs text-ink-light">Chưa có đơn hàng.</p>
                ) : (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {detail.orders.map((o) => (
                      <div key={o.id} className="flex items-center justify-between gap-2 rounded-lg border border-cream-200 px-3 py-2 text-xs">
                        <a href={`/admin/don-hang/${o.id}`} className="font-medium text-brand-700 hover:underline">{o.code}</a>
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px]", ["CANCELLED", "RETURNED", "REFUNDED"].includes(o.status) ? "bg-red-100 text-red-700" : o.status === "COMPLETED" || o.status === "DELIVERED" ? "bg-sage-100 text-sage-700" : "bg-cream-200 text-brand-800")}>
                          {orderStatusLabel(o.status)}
                        </span>
                        <span className="text-ink-muted">{formatDateTime(o.createdAt)}</span>
                        <span className="font-semibold text-ink">{formatVND(o.total)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {detail.addresses.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Địa chỉ đã lưu</p>
                  <div className="space-y-1 text-xs text-ink-muted">
                    {detail.addresses.map((a) => (
                      <p key={a.id}>• {a.fullName} ({a.phone}) – {a.addressLine}, {a.ward}, {a.district}, {a.province} {a.isDefault ? "(mặc định)" : ""}</p>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Ghi chú chăm sóc khách hàng</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} placeholder="VD: Khách thích màu pastel, hay đặt vào cuối tháng..." />
                {canManage ? (
                  <Button size="sm" onClick={saveNotes} disabled={saving}>
                    {saving ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />} Lưu ghi chú
                  </Button>
                ) : (
                  <p className="text-[11px] text-ink-light">Bạn không có quyền sửa ghi chú khách hàng.</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

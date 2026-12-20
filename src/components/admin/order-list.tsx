"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, Eye, Loader2, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatVND, orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface OrderRow {
  id: string;
  code: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  total: string;
  createdAt: string;
  shippingName: string;
  shippingPhone: string;
  items: { id: string; productName: string; variantName: string; quantity: number; image: string | null }[];
  payment: { method: string; status: string; isTest: boolean } | null;
}

const STATUSES = [
  "PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED", "PACKING", "SHIPPING",
  "DELIVERED", "COMPLETED", "CANCELLED", "RETURNED", "REFUNDED",
];

const STATUS_TONE: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-800",
  PENDING_CONFIRMATION: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-brand-100 text-brand-800",
  PACKING: "bg-brand-100 text-brand-800",
  SHIPPING: "bg-sky-100 text-sky-800",
  DELIVERED: "bg-sage-100 text-sage-700",
  COMPLETED: "bg-sage-100 text-sage-700",
  CANCELLED: "bg-red-100 text-red-700",
  RETURNED: "bg-red-100 text-red-700",
  REFUNDED: "bg-stone-200 text-stone-700",
};

export function OrderList() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<OrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") || "all");
  const [paymentStatus, setPaymentStatus] = useState(searchParams.get("paymentStatus") || "all");
  const [paymentMethod, setPaymentMethod] = useState(searchParams.get("paymentMethod") || "all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const buildParams = useCallback(
    (p: number, overrides?: { q?: string }) => {
      const sp = new URLSearchParams({ page: String(p), limit: "20" });
      const query = overrides?.q ?? q;
      if (query.trim()) sp.set("q", query.trim());
      if (status !== "all") sp.set("status", status);
      if (paymentStatus !== "all") sp.set("paymentStatus", paymentStatus);
      if (paymentMethod !== "all") sp.set("paymentMethod", paymentMethod);
      if (from) sp.set("from", from);
      if (to) sp.set("to", to);
      return sp;
    },
    [q, status, paymentStatus, paymentMethod, from, to]
  );

  const load = useCallback(
    async (p: number, overrides?: { q?: string }) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/orders?${buildParams(p, overrides).toString()}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(json.error || "Không tải được đơn hàng");
          return;
        }
        setItems(json.items || []);
        setTotal(json.total || 0);
        setPages(json.pages || 0);
      } finally {
        setLoading(false);
      }
    },
    [buildParams]
  );

  useEffect(() => {
    load(page);
  }, [page, status, paymentStatus, paymentMethod, from, to, load]);

  function onSearch(value: string) {
    setQ(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
      load(1, { q: value });
    }, 350);
  }

  const exportUrl = `/api/admin/orders/export?${new URLSearchParams({
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(status !== "all" ? { status } : {}),
  }).toString()}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Quản lý đơn hàng</h1>
          <p className="mt-0.5 text-sm text-ink-muted">Tổng {total} đơn hàng · đơn quá hạn thanh toán được tự động hủy khi tải trang.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={exportUrl}><Download className="mr-1 h-4 w-4" /> Export CSV (Excel)</a>
          </Button>
          <Button variant="outline" size="sm" onClick={() => load(page)}>
            <RefreshCw className="mr-1 h-4 w-4" /> Làm mới
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
            <Input value={q} onChange={(e) => onSearch(e.target.value)} placeholder="Mã đơn, tên khách, SĐT..." className="pl-9" />
          </div>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger><SelectValue placeholder="Trạng thái đơn" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{orderStatusLabel(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={paymentStatus} onValueChange={(v) => { setPaymentStatus(v); setPage(1); }}>
            <SelectTrigger><SelectValue placeholder="Thanh toán" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Mọi thanh toán</SelectItem>
              {["UNPAID", "PENDING", "PAID", "FAILED", "REFUNDED", "EXPIRED"].map((s) => (
                <SelectItem key={s} value={s}>{paymentStatusLabel(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={paymentMethod} onValueChange={(v) => { setPaymentMethod(v); setPage(1); }}>
            <SelectTrigger><SelectValue placeholder="Phương thức" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Mọi phương thức</SelectItem>
              {["COD", "BANK_TRANSFER", "PAYOS", "VNPAY", "MOMO", "ZALOPAY"].map((m) => (
                <SelectItem key={m} value={m}>{paymentMethodLabel(m)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="Từ ngày" className="text-xs" />
            <span className="text-ink-light">–</span>
            <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="Đến ngày" className="text-xs" />
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mã đơn</TableHead>
              <TableHead>Khách hàng</TableHead>
              <TableHead className="hidden lg:table-cell">Sản phẩm</TableHead>
              <TableHead>Thanh toán</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Tổng tiền</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-ink-muted"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-ink-muted">Không có đơn hàng phù hợp.</TableCell>
              </TableRow>
            ) : (
              items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link href={`/admin/don-hang/${o.id}`} className="font-medium text-brand-700 hover:underline">{o.code}</Link>
                    <p className="text-[11px] text-ink-light">{formatDateTime(o.createdAt)}</p>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm font-medium text-ink">{o.shippingName}</p>
                    <p className="text-[11px] text-ink-muted">{o.shippingPhone}</p>
                  </TableCell>
                  <TableCell className="hidden max-w-[220px] lg:table-cell">
                    <p className="line-clamp-1 text-xs text-ink-muted">
                      {o.items[0]?.productName}{o.items.length > 1 ? ` +${o.items.length - 1} SP khác` : ""}
                    </p>
                    <p className="text-[11px] text-ink-light">{o.items.reduce((s, i) => s + i.quantity, 0)} sản phẩm</p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-ink">{paymentMethodLabel(o.paymentMethod)}</p>
                    <p className={cn("text-[11px]", o.paymentStatus === "PAID" ? "text-sage-700" : o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED" ? "text-red-600" : "text-amber-700")}>
                      {paymentStatusLabel(o.paymentStatus)}
                      {o.payment?.isTest && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] text-amber-800">TEST</span>}
                    </p>
                  </TableCell>
                  <TableCell>
                    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium", STATUS_TONE[o.status] || "bg-cream-200 text-ink")}>
                      {orderStatusLabel(o.status)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-sm font-semibold text-ink">{formatVND(o.total)}</TableCell>
                  <TableCell>
                    <Button asChild size="icon-sm" variant="ghost" title="Xem chi tiết">
                      <Link href={`/admin/don-hang/${o.id}`}><Eye className="h-4 w-4" /></Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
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

      <Badge variant="outline" className="hidden">.</Badge>
    </div>
  );
}

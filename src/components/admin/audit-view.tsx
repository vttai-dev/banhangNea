"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  detail: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
  user: { name: string; email: string; role: { label: string } } | null;
}

const ENTITIES = ["Product", "ProductVariant", "Category", "Order", "Customer", "Coupon", "Promotion", "PromotionTier", "Banner", "Setting", "User", "Review", "Media", "Inventory"];

export function AuditView() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [entity, setEntity] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (p: number, ent: string) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ page: String(p), limit: "25" });
      if (ent !== "all") sp.set("entity", ent);
      const res = await fetch(`/api/admin/audit?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setItems(json.items || []);
        setPages(json.pages || 0);
        setTotal(json.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(page, entity); }, [page, entity, load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink"><ScrollText className="h-5 w-5 text-brand-500" /> Nhật ký hoạt động quản trị</h1>
          <p className="mt-0.5 text-sm text-ink-muted">{total} bản ghi · thông tin bí mật (mật khẩu, token, API key) được che trước khi lưu.</p>
        </div>
        <Select value={entity} onValueChange={(v) => { setEntity(v); setPage(1); }}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả đối tượng</SelectItem>
            {ENTITIES.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thời gian</TableHead>
              <TableHead>Người thực hiện</TableHead>
              <TableHead>Hành động</TableHead>
              <TableHead className="hidden md:table-cell">Đối tượng</TableHead>
              <TableHead className="hidden lg:table-cell">Chi tiết</TableHead>
              <TableHead className="hidden xl:table-cell">IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
            ) : items.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-ink-muted">Chưa có nhật ký.</TableCell></TableRow>
            ) : (
              items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap text-xs text-ink-muted">{formatDateTime(a.createdAt)}</TableCell>
                  <TableCell className="text-xs">
                    <p className="font-medium text-ink">{a.user?.name || "Hệ thống / Khách"}</p>
                    <p className="text-ink-light">{a.user?.role.label || a.user?.email || ""}</p>
                  </TableCell>
                  <TableCell><span className="rounded-full bg-cream-200 px-2 py-0.5 font-mono text-[11px] text-brand-800">{a.action}</span></TableCell>
                  <TableCell className="hidden text-xs text-ink-muted md:table-cell">{a.entity}{a.entityId ? ` · ${a.entityId.slice(0, 10)}…` : ""}</TableCell>
                  <TableCell className="hidden max-w-[320px] lg:table-cell">
                    <p className="line-clamp-2 break-all font-mono text-[10px] text-ink-muted">{a.detail ? JSON.stringify(a.detail) : "—"}</p>
                  </TableCell>
                  <TableCell className="hidden text-[11px] text-ink-light xl:table-cell">{a.ip || "—"}</TableCell>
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
    </div>
  );
}

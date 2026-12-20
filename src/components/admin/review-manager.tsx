"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, EyeOff, Loader2, MessageSquareReply, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ReviewRow {
  id: string;
  customerName: string;
  rating: number;
  content: string;
  status: string;
  adminReply: string | null;
  createdAt: string;
  product: { id: string; name: string; slug: string };
}

export function ReviewManager() {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [status, setStatus] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ReviewRow | null>(null);
  const [replyText, setReplyText] = useState("");

  const load = useCallback(async (st: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/reviews${st !== "all" ? `?status=${st}` : ""}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setReviews(json.reviews || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(status); }, [status, load]);

  async function updateReview(id: string, payload: { status?: string; adminReply?: string | null }, label: string) {
    setBusy(label);
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không cập nhật được đánh giá");
      toast.success(json.message || "Đã cập nhật đánh giá");
      setReplyTo(null);
      load(status);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Duyệt đánh giá sản phẩm</h1>
          <p className="mt-0.5 text-sm text-ink-muted">Đánh giá mới gửi ở trạng thái “Chờ duyệt”. Điểm trung bình sản phẩm tự tính lại từ đánh giá đã duyệt.</p>
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="PENDING">Chờ duyệt</SelectItem>
            <SelectItem value="APPROVED">Đã duyệt</SelectItem>
            <SelectItem value="HIDDEN">Đang ẩn</SelectItem>
            <SelectItem value="all">Tất cả</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center text-ink-muted"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : reviews.length === 0 ? (
        <Card className="px-6 py-12 text-center text-sm text-ink-muted">Không có đánh giá nào.</Card>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{r.customerName}</span>
                    <span className="text-sm text-amber-500">{"★".repeat(r.rating)}<span className="text-cream-300">{"★".repeat(5 - r.rating)}</span></span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", r.status === "APPROVED" ? "bg-sage-100 text-sage-700" : r.status === "PENDING" ? "bg-amber-100 text-amber-800" : "bg-stone-200 text-stone-600")}>
                      {r.status === "APPROVED" ? "Đã duyệt" : r.status === "PENDING" ? "Chờ duyệt" : "Đang ẩn"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    Sản phẩm: <a href={`/san-pham/${r.product.slug}`} target="_blank" className="font-medium text-brand-700 hover:underline">{r.product.name}</a> · {formatDateTime(r.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.status !== "APPROVED" && (
                    <Button size="sm" onClick={() => updateReview(r.id, { status: "APPROVED" }, `approve-${r.id}`)} disabled={busy === `approve-${r.id}`}>
                      {busy === `approve-${r.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1 h-3.5 w-3.5" />} Duyệt
                    </Button>
                  )}
                  {r.status !== "HIDDEN" && (
                    <Button size="sm" variant="outline" onClick={() => updateReview(r.id, { status: "HIDDEN" }, `hide-${r.id}`)} disabled={busy === `hide-${r.id}`}>
                      <EyeOff className="mr-1 h-3.5 w-3.5" /> Ẩn
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => { setReplyTo(r); setReplyText(r.adminReply || ""); }}>
                    <MessageSquareReply className="mr-1 h-3.5 w-3.5" /> Trả lời
                  </Button>
                </div>
              </div>
              <p className="mt-2.5 whitespace-pre-line rounded-xl bg-cream-50 p-3 text-sm leading-relaxed text-ink-muted">{r.content}</p>
              {r.adminReply && (
                <p className="mt-2 rounded-xl bg-brand-50 p-3 text-xs text-brand-800">
                  <b>Phản hồi của cửa hàng:</b> {r.adminReply}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!replyTo} onOpenChange={(open) => !open && setReplyTo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Trả lời đánh giá của {replyTo?.customerName}</DialogTitle>
          </DialogHeader>
          <p className="rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">{replyTo?.content}</p>
          <Textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={4} maxLength={1000} placeholder="Cảm ơn bạn đã ủng hộ NEA..." />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplyTo(null)}>Hủy</Button>
            <Button onClick={() => replyTo && updateReview(replyTo.id, { adminReply: replyText.trim() || null }, "reply")} disabled={busy === "reply"}>
              {busy === "reply" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Lưu phản hồi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <span className="hidden"><Star /></span>
    </div>
  );
}

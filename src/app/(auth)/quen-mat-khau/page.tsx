"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [devResetUrl, setDevResetUrl] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setDevResetUrl("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Email không hợp lệ");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Không gửi được yêu cầu");
        return;
      }
      setMessage(json.message || "Nếu email tồn tại, hướng dẫn đặt lại mật khẩu đã được tạo.");
      if (json.devResetUrl) setDevResetUrl(json.devResetUrl);
    } catch {
      setError("Không kết nối được máy chủ, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Quên mật khẩu</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Nhập email đã đăng ký, chúng tôi sẽ tạo liên kết đặt lại mật khẩu (có hiệu lực 30 phút).
      </p>

      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" autoComplete="email" required />
        </div>
        {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600" role="alert">{error}</p>}
        {message && (
          <div className="rounded-xl bg-sage-50 p-3 text-xs leading-relaxed text-sage-700">
            <p className="flex items-center gap-1.5 font-medium"><MailCheck className="h-4 w-4" /> {message}</p>
            {devResetUrl && (
              <p className="mt-2 break-all">
                Môi trường phát triển chưa có dịch vụ email. Liên kết đặt lại mật khẩu:{" "}
                <Link href={devResetUrl.replace(/^https?:\/\/[^/]+/, "")} className="font-medium underline">
                  Đặt lại mật khẩu ngay
                </Link>
                <span className="mt-1 block text-[11px] text-ink-light">(Liên kết cũng được ghi ra log máy chủ để quản trị viên gửi thủ công.)</span>
              </p>
            )}
          </div>
        )}
        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          {loading ? "Đang xử lý..." : "Gửi yêu cầu đặt lại mật khẩu"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-muted">
        <Link href="/dang-nhap" className="font-medium text-brand-700 hover:underline">← Quay lại đăng nhập</Link>
      </p>
    </Card>
  );
}

"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Mật khẩu tối thiểu 8 ký tự");
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return setError("Mật khẩu cần có cả chữ và số");
    if (password !== confirm) return setError("Mật khẩu nhập lại không khớp");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Không đặt lại được mật khẩu");
        return;
      }
      setDone(true);
    } catch {
      setError("Không kết nối được máy chủ, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <Card className="p-6 text-center sm:p-8">
        <h1 className="font-display text-xl font-semibold text-ink">Liên kết không hợp lệ</h1>
        <p className="mt-2 text-sm text-ink-muted">Thiếu mã đặt lại mật khẩu. Vui lòng yêu cầu liên kết mới.</p>
        <Button asChild className="mt-4"><Link href="/quen-mat-khau">Yêu cầu đặt lại mật khẩu</Link></Button>
      </Card>
    );
  }

  if (done) {
    return (
      <Card className="p-6 text-center sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sage-100 text-sage-600">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <h1 className="mt-3 font-display text-xl font-semibold text-ink">Đặt lại mật khẩu thành công</h1>
        <p className="mt-1 text-sm text-ink-muted">Bạn có thể đăng nhập bằng mật khẩu mới.</p>
        <Button asChild className="mt-4"><Link href="/dang-nhap">Đăng nhập</Link></Button>
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Đặt lại mật khẩu</h1>
      <p className="mt-1 text-sm text-ink-muted">Tạo mật khẩu mới cho tài khoản của bạn.</p>
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="password">Mật khẩu mới</Label>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự, có chữ và số" autoComplete="new-password" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Nhập lại mật khẩu mới</Label>
          <Input id="confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
        </div>
        {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          {loading ? "Đang lưu..." : "Xác nhận mật khẩu mới"}
        </Button>
      </form>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-cream-100" />}>
      <ResetForm />
    </Suspense>
  );
}

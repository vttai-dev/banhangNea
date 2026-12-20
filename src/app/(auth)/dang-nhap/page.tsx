"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", { email: email.trim(), password, redirect: false });
      if (res?.error) {
        setError("Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa.");
        return;
      }
      toast.success("Đăng nhập thành công");
      // Chỉ chuyển hướng tới đường dẫn nội bộ
      const safeUrl = callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/";
      router.push(safeUrl);
      router.refresh();
    } catch {
      setError("Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Đăng nhập</h1>
      <p className="mt-1 text-sm text-ink-muted">Chào mừng bạn trở lại với NEA Stationery!</p>

      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" className="pl-9" autoComplete="email" required />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Mật khẩu</Label>
            <Link href="/quen-mat-khau" className="text-xs font-medium text-brand-700 hover:underline">Quên mật khẩu?</Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="pl-9" autoComplete="current-password" required />
          </div>
        </div>

        {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600" role="alert">{error}</p>}

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          {loading ? "Đang đăng nhập..." : "Đăng nhập"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-muted">
        Chưa có tài khoản?{" "}
        <Link href={`/dang-ky${callbackUrl !== "/" ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`} className="font-medium text-brand-700 hover:underline">
          Đăng ký ngay
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-ink-light">
        Bạn cũng có thể <Link href="/thanh-toan" className="underline hover:text-brand-700">mua hàng không cần đăng ký</Link>.
      </p>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-cream-100" />}>
      <LoginForm />
    </Suspense>
  );
}

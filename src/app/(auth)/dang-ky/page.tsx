"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.name.trim().length < 2) return setError("Vui lòng nhập họ tên (tối thiểu 2 ký tự)");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError("Email không hợp lệ");
    if (form.phone.trim() && !/^(0|\+84)\d{9,10}$/.test(form.phone.trim())) return setError("Số điện thoại không hợp lệ");
    if (form.password.length < 8) return setError("Mật khẩu tối thiểu 8 ký tự");
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) return setError("Mật khẩu cần có cả chữ và số");
    if (form.password !== form.confirm) return setError("Mật khẩu nhập lại không khớp");

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Không đăng ký được tài khoản");
        return;
      }
      toast.success("Đăng ký thành công! Đang đăng nhập...");
      const login = await signIn("credentials", { email: form.email.trim(), password: form.password, redirect: false });
      if (login?.error) {
        router.push("/dang-nhap");
        return;
      }
      const safeUrl = callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/";
      router.push(safeUrl);
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Tạo tài khoản</h1>
      <p className="mt-1 text-sm text-ink-muted">Lưu sản phẩm yêu thích và theo dõi đơn hàng dễ dàng hơn.</p>

      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">Họ và tên *</Label>
          <Input id="name" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Nguyễn Minh Anh" autoComplete="name" maxLength={80} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email *</Label>
          <Input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="ban@email.com" autoComplete="email" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Số điện thoại (không bắt buộc)</Label>
          <Input id="phone" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="0901234567" inputMode="tel" autoComplete="tel" maxLength={15} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password">Mật khẩu *</Label>
            <Input id="password" type="password" value={form.password} onChange={(e) => update("password", e.target.value)} placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Nhập lại mật khẩu *</Label>
            <Input id="confirm" type="password" value={form.confirm} onChange={(e) => update("confirm", e.target.value)} placeholder="••••••••" autoComplete="new-password" required />
          </div>
        </div>
        <p className="text-[11px] text-ink-light">Mật khẩu tối thiểu 8 ký tự, bao gồm cả chữ và số.</p>

        {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600" role="alert">{error}</p>}

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          {loading ? "Đang tạo tài khoản..." : "Đăng ký"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-muted">
        Đã có tài khoản?{" "}
        <Link href="/dang-nhap" className="font-medium text-brand-700 hover:underline">Đăng nhập</Link>
      </p>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-cream-100" />}>
      <RegisterForm />
    </Suspense>
  );
}

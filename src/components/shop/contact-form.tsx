"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ContactForm({ email, storeName }: { email: string; storeName: string }) {
  const [form, setForm] = useState({ name: "", phone: "", subject: "", message: "" });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast.error("Vui lòng nhập họ tên");
    if (form.message.trim().length < 5) return toast.error("Vui lòng nhập nội dung cần hỗ trợ");
    if (!email) return toast.error("Cửa hàng chưa cấu hình email liên hệ");

    // Chưa tích hợp dịch vụ email trả phí: mở ứng dụng email của khách với nội dung soạn sẵn.
    const subject = encodeURIComponent(`[${storeName}] ${form.subject.trim() || "Yêu cầu hỗ trợ"}`);
    const body = encodeURIComponent(
      `Họ tên: ${form.name.trim()}\nSố điện thoại: ${form.phone.trim() || "(không có)"}\n\nNội dung:\n${form.message.trim()}`
    );
    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
    toast.info("Đang mở ứng dụng email của bạn để gửi nội dung liên hệ...");
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="cName">Họ và tên *</Label>
          <Input id="cName" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Nguyễn Minh Anh" maxLength={80} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cPhone">Số điện thoại</Label>
          <Input id="cPhone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="0901234567" inputMode="tel" maxLength={15} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cSubject">Chủ đề</Label>
        <Input id="cSubject" value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="VD: Hỏi về đơn hàng NEA2612..." maxLength={120} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cMessage">Nội dung *</Label>
        <Textarea id="cMessage" rows={5} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} placeholder="Mô tả nội dung bạn cần hỗ trợ..." maxLength={2000} />
      </div>
      <Button type="submit" className="w-full sm:w-auto">
        <Send className="mr-1.5 h-4 w-4" /> Gửi nội dung qua email
      </Button>
      <p className="text-[11px] leading-relaxed text-ink-light">
        Nút gửi sẽ mở ứng dụng email trên thiết bị của bạn với nội dung soạn sẵn gửi tới {email || "email cửa hàng"}. Bạn cũng có thể gọi hotline hoặc nhắn Zalo để được hỗ trợ nhanh hơn.
      </p>
    </form>
  );
}

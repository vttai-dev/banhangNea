"use client";

import { useEffect, useState } from "react";
import { Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROVINCES } from "@/lib/provinces";
import { formatDate } from "@/lib/format";

interface ProfileUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: string;
  role: { name: string; label: string };
}

interface AddressItem {
  id: string;
  fullName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  addressLine: string;
  isDefault: boolean;
}

export function AccountView({ user }: { user: ProfileUser }) {
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwd, setPwd] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [savingPwd, setSavingPwd] = useState(false);

  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [addrLoading, setAddrLoading] = useState(true);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addr, setAddr] = useState({ fullName: user.name, phone: user.phone || "", province: "", district: "", ward: "", addressLine: "" });
  const [savingAddr, setSavingAddr] = useState(false);

  useEffect(() => {
    fetch("/api/account/addresses")
      .then((r) => (r.ok ? r.json() : { addresses: [] }))
      .then((json) => setAddresses(json.addresses || []))
      .catch(() => undefined)
      .finally(() => setAddrLoading(false));
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (profile.name.trim().length < 2) {
      toast.error("Họ tên tối thiểu 2 ký tự");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profile.name.trim(), phone: profile.phone.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không cập nhật được thông tin");
        return;
      }
      toast.success(json.message || "Đã cập nhật thông tin");
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pwd.newPassword.length < 8) {
      toast.error("Mật khẩu mới tối thiểu 8 ký tự");
      return;
    }
    if (!/[A-Za-z]/.test(pwd.newPassword) || !/\d/.test(pwd.newPassword)) {
      toast.error("Mật khẩu mới cần có cả chữ và số");
      return;
    }
    if (pwd.newPassword !== pwd.confirm) {
      toast.error("Mật khẩu nhập lại không khớp");
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: pwd.currentPassword, newPassword: pwd.newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không đổi được mật khẩu");
        return;
      }
      toast.success(json.message || "Đổi mật khẩu thành công");
      setPwd({ currentPassword: "", newPassword: "", confirm: "" });
    } finally {
      setSavingPwd(false);
    }
  }

  async function addAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!addr.province) return toast.error("Chọn tỉnh/thành phố");
    if (!addr.district.trim() || !addr.ward.trim() || addr.addressLine.trim().length < 3) {
      return toast.error("Vui lòng nhập đầy đủ quận/huyện, phường/xã và địa chỉ");
    }
    if (!/^(0|\+84)\d{9,10}$/.test(addr.phone.trim())) return toast.error("Số điện thoại không hợp lệ");
    setSavingAddr(true);
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: addr.fullName.trim(),
          phone: addr.phone.trim(),
          province: addr.province,
          district: addr.district.trim(),
          ward: addr.ward.trim(),
          addressLine: addr.addressLine.trim(),
          isDefault: addresses.length === 0,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không lưu được địa chỉ");
        return;
      }
      setAddresses((list) => [json.address, ...list]);
      setShowAddrForm(false);
      setAddr({ ...addr, district: "", ward: "", addressLine: "" });
      toast.success("Đã lưu địa chỉ");
    } finally {
      setSavingAddr(false);
    }
  }

  async function deleteAddress(id: string) {
    setAddresses((list) => list.filter((a) => a.id !== id));
    const res = await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) toast.error("Không xóa được địa chỉ");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="section-title">Thông tin tài khoản</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Xin chào <b className="text-ink">{user.name}</b> · {user.role.label} · Thành viên từ {formatDate(user.createdAt)}
        </p>
      </div>

      <Card className="p-5">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Thông tin cá nhân</h2>
        <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="accName">Họ và tên</Label>
            <Input id="accName" value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} maxLength={80} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="accPhone">Số điện thoại</Label>
            <Input id="accPhone" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} inputMode="tel" maxLength={15} placeholder="0901234567" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="accEmail">Email (không thể thay đổi)</Label>
            <Input id="accEmail" value={user.email} disabled className="bg-cream-50" />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Lưu thông tin
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Đổi mật khẩu</h2>
        <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="curPwd">Mật khẩu hiện tại</Label>
            <Input id="curPwd" type="password" value={pwd.currentPassword} onChange={(e) => setPwd((p) => ({ ...p, currentPassword: e.target.value }))} autoComplete="current-password" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPwd">Mật khẩu mới</Label>
            <Input id="newPwd" type="password" value={pwd.newPassword} onChange={(e) => setPwd((p) => ({ ...p, newPassword: e.target.value }))} autoComplete="new-password" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmPwd">Nhập lại mật khẩu mới</Label>
            <Input id="confirmPwd" type="password" value={pwd.confirm} onChange={(e) => setPwd((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" variant="outline" disabled={savingPwd}>
              {savingPwd ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Đổi mật khẩu
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-ink">Sổ địa chỉ giao hàng</h2>
          <Button type="button" size="sm" variant="outline" onClick={() => setShowAddrForm((s) => !s)}>
            <Plus className="mr-1 h-4 w-4" /> Thêm địa chỉ
          </Button>
        </div>

        {showAddrForm && (
          <form onSubmit={addAddress} className="mb-4 grid gap-3 rounded-xl border border-cream-300 bg-cream-50 p-4 sm:grid-cols-2" noValidate>
            <div className="space-y-1.5">
              <Label>Người nhận</Label>
              <Input value={addr.fullName} onChange={(e) => setAddr((a) => ({ ...a, fullName: e.target.value }))} maxLength={80} />
            </div>
            <div className="space-y-1.5">
              <Label>Số điện thoại</Label>
              <Input value={addr.phone} onChange={(e) => setAddr((a) => ({ ...a, phone: e.target.value }))} inputMode="tel" maxLength={15} />
            </div>
            <div className="space-y-1.5">
              <Label>Tỉnh / Thành phố</Label>
              <Select value={addr.province} onValueChange={(v) => setAddr((a) => ({ ...a, province: v }))}>
                <SelectTrigger><SelectValue placeholder="Chọn tỉnh/thành" /></SelectTrigger>
                <SelectContent>
                  {PROVINCES.map((p) => (
                    <SelectItem key={p.code} value={p.name}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Quận / Huyện</Label>
              <Input value={addr.district} onChange={(e) => setAddr((a) => ({ ...a, district: e.target.value }))} maxLength={100} placeholder="VD: Quận 1" />
            </div>
            <div className="space-y-1.5">
              <Label>Phường / Xã</Label>
              <Input value={addr.ward} onChange={(e) => setAddr((a) => ({ ...a, ward: e.target.value }))} maxLength={100} placeholder="VD: Phường Bến Nghé" />
            </div>
            <div className="space-y-1.5">
              <Label>Địa chỉ cụ thể</Label>
              <Input value={addr.addressLine} onChange={(e) => setAddr((a) => ({ ...a, addressLine: e.target.value }))} maxLength={200} placeholder="Số nhà, tên đường..." />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" size="sm" disabled={savingAddr}>
                {savingAddr ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
                Lưu địa chỉ
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setShowAddrForm(false)}>Hủy</Button>
            </div>
          </form>
        )}

        {addrLoading ? (
          <p className="text-sm text-ink-muted">Đang tải địa chỉ...</p>
        ) : addresses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cream-300 p-4 text-center text-sm text-ink-muted">
            Bạn chưa lưu địa chỉ nào. Thêm địa chỉ để thanh toán nhanh hơn.
          </p>
        ) : (
          <div className="space-y-2.5">
            {addresses.map((a) => (
              <div key={a.id} className="flex items-start justify-between gap-3 rounded-xl border border-cream-200 p-3.5 text-sm">
                <div className="flex gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                  <div>
                    <p className="font-medium text-ink">
                      {a.fullName} · {a.phone}
                      {a.isDefault && <span className="ml-2 rounded-full bg-cream-200 px-2 py-0.5 text-[10px] font-medium text-brand-800">Mặc định</span>}
                    </p>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {a.addressLine}, {a.ward}, {a.district}, {a.province}
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => deleteAddress(a.id)} className="rounded-lg p-1.5 text-ink-light hover:bg-red-50 hover:text-red-500" aria-label="Xóa địa chỉ">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

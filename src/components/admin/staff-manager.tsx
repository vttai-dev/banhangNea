"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, Lock, LockOpen, Plus, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLE_LABELS, STAFF_ROLES } from "@/lib/rbac";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

interface StaffRow {
  id: string; name: string; email: string; phone: string | null; isActive: boolean;
  lastLoginAt: string | null; createdAt: string; role: { id: string; name: string; label: string };
}

const EMPTY_CREATE = { name: "", email: "", phone: "", password: "", role: "SALES_STAFF" };

export function StaffManager() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [pwdUser, setPwdUser] = useState<StaffRow | null>(null);
  const [newPwd, setNewPwd] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/staff", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setStaff(json.staff || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function patchStaff(id: string, payload: Record<string, unknown>, label: string) {
    setBusy(label);
    try {
      const res = await fetch(`/api/admin/staff/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không cập nhật được nhân viên");
        return false;
      }
      toast.success(json.message || "Đã cập nhật");
      load();
      return true;
    } finally {
      setBusy(null);
    }
  }

  async function changeRole(s: StaffRow, role: string) {
    if (role === s.role.name) return;
    await patchStaff(s.id, { role }, `role-${s.id}`);
  }

  async function toggleActive(s: StaffRow) {
    if (s.isActive && !confirm(`Khóa tài khoản ${s.name} (${s.email})?`)) return;
    const ok = await patchStaff(s.id, { isActive: !s.isActive }, `active-${s.id}`);
    if (ok) toast.success(!s.isActive ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản");
  }

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    if (createForm.name.trim().length < 2) return toast.error("Nhập họ tên");
    if (!/^\S+@\S+\.\S+$/.test(createForm.email.trim())) return toast.error("Email không hợp lệ");
    if (createForm.password.length < 8) return toast.error("Mật khẩu tối thiểu 8 ký tự");
    if (!/[A-Za-z]/.test(createForm.password) || !/\d/.test(createForm.password)) return toast.error("Mật khẩu cần có cả chữ và số");
    setBusy("create");
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createForm.name.trim(), email: createForm.email.trim(), phone: createForm.phone.trim(),
          password: createForm.password, role: createForm.role,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(json.error || "Không tạo được nhân viên");
      toast.success(json.message || "Đã tạo nhân viên");
      setCreateOpen(false);
      setCreateForm(EMPTY_CREATE);
      load();
    } finally {
      setBusy(null);
    }
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwdUser) return;
    if (newPwd.length < 8 || !/[A-Za-z]/.test(newPwd) || !/\d/.test(newPwd)) {
      return toast.error("Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số");
    }
    const ok = await patchStaff(pwdUser.id, { newPassword: newPwd }, "pwd");
    if (ok) {
      toast.success("Đã đặt lại mật khẩu");
      setPwdUser(null);
      setNewPwd("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink"><UserCog className="h-5 w-5 text-brand-500" /> Nhân viên & phân quyền</h1>
          <p className="mt-0.5 text-sm text-ink-muted">Phân quyền được kiểm tra ở cả middleware, giao diện và từng API quản trị.</p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="mr-1 h-4 w-4" /> Thêm nhân viên</Button>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {STAFF_ROLES.map((r) => (
          <Card key={r} className="p-3.5">
            <p className="text-sm font-semibold text-ink">{ROLE_LABELS[r]}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
              {r === "SUPER_ADMIN" && "Toàn quyền hệ thống, cài đặt, nhân viên, nhật ký."}
              {r === "SALES_STAFF" && "Sản phẩm, danh mục, khách hàng, khuyến mãi, media, giao diện."}
              {r === "WAREHOUSE_STAFF" && "Xem sản phẩm/đơn, nhập xuất kho, kiểm kê, xem giá nhập."}
              {r === "ORDER_STAFF" && "Xử lý đơn hàng, xác nhận thanh toán, xem khách hàng & kho."}
            </p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nhân viên</TableHead>
              <TableHead>Vai trò</TableHead>
              <TableHead className="hidden md:table-cell">Đăng nhập gần nhất</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
            ) : staff.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-ink-muted">Chưa có nhân viên nào. Hãy chạy seed để tạo tài khoản quản trị đầu tiên.</TableCell></TableRow>
            ) : (
              staff.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <p className="text-sm font-medium text-ink">{s.name}</p>
                    <p className="text-[11px] text-ink-muted">{s.email}{s.phone ? ` · ${s.phone}` : ""}</p>
                  </TableCell>
                  <TableCell>
                    <Select value={s.role.name} onValueChange={(v) => changeRole(s, v)} disabled={busy === `role-${s.id}`}>
                      <SelectTrigger className="h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STAFF_ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="hidden text-xs text-ink-muted md:table-cell">{s.lastLoginAt ? formatDateTime(s.lastLoginAt) : "Chưa đăng nhập"}</TableCell>
                  <TableCell>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", s.isActive ? "bg-sage-100 text-sage-700" : "bg-red-100 text-red-700")}>
                      {s.isActive ? "Đang hoạt động" : "Đã khóa"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" className="text-xs" onClick={() => { setPwdUser(s); setNewPwd(""); }}>
                        <KeyRound className="mr-1 h-3.5 w-3.5" /> Mật khẩu
                      </Button>
                      <Button size="sm" variant="ghost" className={cn("text-xs", s.isActive && "text-red-600 hover:bg-red-50")} onClick={() => toggleActive(s)} disabled={busy === `active-${s.id}`}>
                        {s.isActive ? <><Lock className="mr-1 h-3.5 w-3.5" /> Khóa</> : <><LockOpen className="mr-1 h-3.5 w-3.5" /> Mở khóa</>}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Tạo nhân viên */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thêm tài khoản nhân viên</DialogTitle>
            <DialogDescription>Không dùng mật khẩu mặc định ở production. Hãy yêu cầu nhân viên đổi mật khẩu sau lần đăng nhập đầu.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createStaff} className="grid gap-3.5 sm:grid-cols-2" noValidate>
            <div className="space-y-1.5">
              <Label>Họ và tên *</Label>
              <Input value={createForm.name} onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))} maxLength={80} />
            </div>
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input type="email" value={createForm.email} onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))} maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <Label>Số điện thoại</Label>
              <Input value={createForm.phone} onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))} maxLength={20} />
            </div>
            <div className="space-y-1.5">
              <Label>Vai trò *</Label>
              <Select value={createForm.role} onValueChange={(v) => setCreateForm((f) => ({ ...f, role: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAFF_ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Mật khẩu ban đầu * (tối thiểu 8 ký tự, có chữ và số)</Label>
              <Input type="text" value={createForm.password} onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))} placeholder="VD: Nea@2026abc" autoComplete="new-password" />
            </div>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={busy === "create"}>{busy === "create" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Tạo tài khoản</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Đặt lại mật khẩu */}
      <Dialog open={!!pwdUser} onOpenChange={(open) => !open && setPwdUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đặt lại mật khẩu cho {pwdUser?.name}</DialogTitle>
            <DialogDescription>{pwdUser?.email} · Mật khẩu mới tối thiểu 8 ký tự, gồm cả chữ và số.</DialogDescription>
          </DialogHeader>
          <form onSubmit={resetPassword} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Mật khẩu mới</Label>
              <Input type="text" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="VD: Nea@2026xyz" autoComplete="new-password" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPwdUser(null)}>Hủy</Button>
              <Button type="submit" disabled={busy === "pwd"}>{busy === "pwd" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Đặt lại mật khẩu</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

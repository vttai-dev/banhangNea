import type { Metadata } from "next";
import { Suspense } from "react";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { OrderList } from "@/components/admin/order-list";

export const metadata: Metadata = { title: "Đơn hàng" };

export default async function AdminOrdersPage() {
  const session = await auth();
  const canManage = hasPermission(session?.user?.permissions, PERMISSIONS.ORDERS_MANAGE);
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-cream-100" />}>
      <OrderList />
      {!canManage && (
        <p className="mt-3 text-xs text-ink-light">Bạn chỉ có quyền xem đơn hàng, không thể cập nhật trạng thái/xác nhận thanh toán.</p>
      )}
    </Suspense>
  );
}

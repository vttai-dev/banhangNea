import type { Metadata } from "next";
import { auth } from "@/auth";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { OrderDetail } from "@/components/admin/order-detail";

export const metadata: Metadata = { title: "Chi tiết đơn hàng" };

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const canManage = hasPermission(session?.user?.permissions, PERMISSIONS.ORDERS_MANAGE);
  return <OrderDetail orderId={id} canManage={canManage} />;
}

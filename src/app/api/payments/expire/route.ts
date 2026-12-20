import { getClientIp, ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { expirePendingOrders } from "@/lib/orders";
import { writeAuditLog } from "@/lib/audit";

/**
 * POST /api/payments/expire – hủy các đơn quá hạn thanh toán và hoàn tồn kho.
 * Có thể gọi định kỳ bằng cron (ví dụ mỗi 5 phút) kèm header x-cron-secret nếu cấu hình CRON_SECRET.
 */
export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const headerSecret = req.headers.get("x-cron-secret");
  const isCron = !!cronSecret && headerSecret === cronSecret;

  if (!isCron) {
    const { session, response } = await requireStaff(PERMISSIONS.ORDERS_MANAGE);
    if (response) return response;
    const count = await expirePendingOrders();
    await writeAuditLog({
      userId: session!.user.id,
      action: "payment.expire_run",
      entity: "Order",
      detail: { expired: count },
      ip: getClientIp(req),
    });
    return ok({ expired: count, message: `Đã hủy ${count} đơn quá hạn thanh toán` });
  }

  const count = await expirePendingOrders();
  return ok({ expired: count });
}

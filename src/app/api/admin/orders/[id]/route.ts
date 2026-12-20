import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { orderStatusUpdateSchema } from "@/lib/validation";
import { updateOrderStatus, OrderError } from "@/lib/orders";
import { writeAuditLog } from "@/lib/audit";

/** GET /api/admin/orders/[id] – chi tiết đơn hàng */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireStaff(PERMISSIONS.ORDERS_VIEW);
  if (response) return response;
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      payment: { include: { transactions: { orderBy: { createdAt: "desc" } } } },
      shipping: true,
      statusLog: { orderBy: { createdAt: "asc" }, include: { createdBy: { select: { name: true } } } },
      customer: true,
      coupon: { select: { code: true, name: true } },
    },
  });
  if (!order) return fail("Không tìm thấy đơn hàng", 404);
  return ok({ order });
}

const patchSchema = z.union([
  orderStatusUpdateSchema.extend({ internalNote: z.string().max(1000).optional() }),
  z.object({ internalNote: z.string().max(1000) }),
]);

/** PATCH /api/admin/orders/[id] – đổi trạng thái / ghi chú nội bộ / mã vận đơn */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.ORDERS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Dữ liệu cập nhật đơn hàng không hợp lệ", 422);
  const body = parsed.data as {
    status?: string;
    note?: string;
    trackingCode?: string;
    shippingProvider?: string;
    cancelReason?: string;
    internalNote?: string;
  };

  try {
    let order = await prisma.order.findUnique({ where: { id } });
    if (!order) return fail("Không tìm thấy đơn hàng", 404);

    if (body.internalNote !== undefined) {
      order = await prisma.order.update({ where: { id }, data: { internalNote: body.internalNote } });
    }

    if (body.trackingCode || body.shippingProvider) {
      await prisma.order.update({
        where: { id },
        data: {
          ...(body.trackingCode ? { trackingCode: body.trackingCode } : {}),
          ...(body.shippingProvider ? { shippingProvider: body.shippingProvider } : {}),
        },
      });
      await prisma.shipping.updateMany({
        where: { orderId: id },
        data: {
          ...(body.trackingCode ? { trackingCode: body.trackingCode } : {}),
          ...(body.shippingProvider ? { provider: body.shippingProvider } : {}),
        },
      });
    }

    if (body.status) {
      const updated = await updateOrderStatus(id, body.status as never, {
        note: body.note,
        trackingCode: body.trackingCode,
        shippingProvider: body.shippingProvider,
        cancelReason: body.cancelReason,
        actorId: session!.user.id,
      });
      order = updated;
    }

    await writeAuditLog({
      userId: session!.user.id,
      action: "order.update",
      entity: "Order",
      entityId: id,
      detail: {
        code: order?.code,
        status: body.status,
        trackingCode: body.trackingCode,
      },
      ip: getClientIp(req),
    });

    return ok({ order, message: "Đã cập nhật đơn hàng" });
  } catch (err) {
    if (err instanceof OrderError) return fail(err.message, err.status);
    console.error("[api/admin/orders PATCH]", (err as Error).message);
    return fail("Không cập nhật được đơn hàng", 500);
  }
}

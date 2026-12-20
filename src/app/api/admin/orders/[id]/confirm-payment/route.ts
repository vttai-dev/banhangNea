import { z } from "zod";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { confirmPayment, OrderError } from "@/lib/orders";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  note: z.string().trim().max(300).optional().or(z.literal("")),
  amount: z.number().min(0).optional(),
});

/** POST /api/admin/orders/[id]/confirm-payment – xác nhận thanh toán thủ công (CK / COD) */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.ORDERS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = schema.safeParse((await readJson(req)) ?? {});
  if (!parsed.success) return fail("Dữ liệu không hợp lệ", 422);

  try {
    const result = await confirmPayment(id, {
      actorId: session!.user.id,
      note: parsed.data.note || undefined,
      amount: parsed.data.amount,
    });

    await writeAuditLog({
      userId: session!.user.id,
      action: "payment.confirm",
      entity: "Order",
      entityId: id,
      detail: { code: result.order.code, amount: Number(result.payment.amount), alreadyPaid: result.alreadyPaid },
      ip: getClientIp(req),
    });

    return ok({
      order: result.order,
      payment: result.payment,
      alreadyPaid: result.alreadyPaid,
      message: result.alreadyPaid ? "Đơn hàng đã được xác nhận thanh toán trước đó" : "Đã xác nhận thanh toán",
    });
  } catch (err) {
    if (err instanceof OrderError) return fail(err.message, err.status);
    console.error("[api/admin/orders confirm-payment]", (err as Error).message);
    return fail("Không xác nhận được thanh toán", 500);
  }
}

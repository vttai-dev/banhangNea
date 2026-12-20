import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { adjustInventory } from "@/lib/inventory";
import { writeAuditLog } from "@/lib/audit";

const adjustSchema = z.object({
  variantId: z.string().min(1),
  type: z.enum(["IMPORT", "EXPORT", "ADJUST", "STOCKTAKE"]),
  quantity: z.number().int(),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

/** POST /api/admin/inventory/adjust – nhập/xuất/điều chỉnh/kiểm kê kho */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.INVENTORY_MANAGE);
  if (response) return response;

  const parsed = adjustSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Dữ liệu kho không hợp lệ", 422);
  const d = parsed.data;

  if ((d.type === "IMPORT" || d.type === "EXPORT") && d.quantity <= 0) {
    return fail("Số lượng nhập/xuất phải lớn hơn 0", 422);
  }
  if (d.type === "STOCKTAKE" && d.quantity < 0) return fail("Số đếm kiểm kê không hợp lệ", 422);

  try {
    const result = await adjustInventory({
      variantId: d.variantId,
      type: d.type,
      quantity: d.quantity,
      note: d.note || undefined,
      createdById: session!.user.id,
    });

    await writeAuditLog({
      userId: session!.user.id,
      action: `inventory.${d.type.toLowerCase()}`,
      entity: "Inventory",
      entityId: d.variantId,
      detail: { delta: result.delta, after: result.inventory.quantity, note: d.note },
      ip: getClientIp(req),
    });

    const variant = await prisma.productVariant.findUnique({
      where: { id: d.variantId },
      select: { sku: true },
    });

    return ok({
      inventory: result.inventory,
      transaction: result.transaction,
      delta: result.delta,
      message: `Đã cập nhật kho SKU ${variant?.sku ?? ""}: tồn hiện tại ${result.inventory.quantity}`,
    });
  } catch (err) {
    return fail((err as Error).message || "Không cập nhật được kho", 400);
  }
}

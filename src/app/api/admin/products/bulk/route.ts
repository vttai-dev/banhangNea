import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const bulkSchema = z.object({
  variantIds: z.array(z.string().min(1)).min(1).max(500),
  mode: z.enum(["price_percent", "price_set", "stock_set", "stock_add"]),
  value: z.number(),
});

/** POST /api/admin/products/bulk – chỉnh sửa giá/tồn kho hàng loạt trên các biến thể */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.PRODUCTS_MANAGE);
  if (response) return response;

  const parsed = bulkSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Dữ liệu chỉnh sửa hàng loạt không hợp lệ", 422);
  const { variantIds, mode, value } = parsed.data;

  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: { inventory: true },
  });
  if (!variants.length) return fail("Không tìm thấy biến thể", 404);

  let updated = 0;
  const errors: string[] = [];

  await prisma.$transaction(async (tx) => {
    for (const v of variants) {
      if (mode === "price_percent") {
        if (value <= -100) {
          errors.push(`${v.sku}: phần trăm không hợp lệ`);
          continue;
        }
        const newPrice = Math.max(0, Math.round((Number(v.price) * (100 + value)) / 100 / 1000) * 1000);
        const newSale =
          v.salePrice != null && Number(v.salePrice) < newPrice ? Number(v.salePrice) : null;
        await tx.productVariant.update({
          where: { id: v.id },
          data: { price: newPrice, salePrice: newSale },
        });
        updated++;
      } else if (mode === "price_set") {
        if (value < 0) {
          errors.push(`${v.sku}: giá không hợp lệ`);
          continue;
        }
        await tx.productVariant.update({
          where: { id: v.id },
          data: { price: Math.round(value), salePrice: null },
        });
        updated++;
      } else if (mode === "stock_set") {
        const newStock = Math.max(0, Math.round(value));
        if (!v.inventory) continue;
        if (newStock < v.inventory.reserved) {
          errors.push(`${v.sku}: tồn mới nhỏ hơn số đang giữ (${v.inventory.reserved})`);
          continue;
        }
        await tx.inventory.update({ where: { variantId: v.id }, data: { quantity: newStock } });
        await tx.inventoryTransaction.create({
          data: {
            variantId: v.id,
            type: "STOCKTAKE",
            quantity: newStock - v.inventory.quantity,
            beforeQty: v.inventory.quantity,
            afterQty: newStock,
            note: "Cập nhật tồn kho hàng loạt",
            createdById: session!.user.id,
          },
        });
        updated++;
      } else if (mode === "stock_add") {
        const delta = Math.round(value);
        if (!v.inventory) continue;
        const after = v.inventory.quantity + delta;
        if (after < v.inventory.reserved) {
          errors.push(`${v.sku}: tồn sau điều chỉnh nhỏ hơn số đang giữ`);
          continue;
        }
        await tx.inventory.update({ where: { variantId: v.id }, data: { quantity: after } });
        await tx.inventoryTransaction.create({
          data: {
            variantId: v.id,
            type: delta >= 0 ? "IMPORT" : "EXPORT",
            quantity: delta,
            beforeQty: v.inventory.quantity,
            afterQty: after,
            note: "Nhập/xuất kho hàng loạt",
            createdById: session!.user.id,
          },
        });
        updated++;
      }
    }
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "product.bulk_update",
    entity: "ProductVariant",
    detail: { mode, value, count: updated, errors: errors.length },
    ip: getClientIp(req),
  });

  return ok({ updated, errors, message: `Đã cập nhật ${updated} biến thể` });
}

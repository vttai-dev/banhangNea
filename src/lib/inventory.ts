import type { InventoryTxnType, Prisma } from "@prisma/client";

/**
 * Các hàm tồn kho – tất cả nhận TransactionClient để đảm bảo nằm trong cùng transaction
 * với đơn hàng. Dùng câu lệnh SQL có điều kiện để tránh bán vượt tồn khi nhiều khách mua cùng lúc.
 */

type Tx = Prisma.TransactionClient;

async function currentStock(tx: Tx, variantId: string) {
  return tx.inventory.findUnique({ where: { variantId } });
}

/** Giữ chỗ tồn kho khi tạo đơn. Trả false nếu không đủ hàng khả dụng. */
export async function reserveStock(
  tx: Tx,
  variantId: string,
  qty: number,
  orderId: string,
  note = "Giữ tồn kho khi tạo đơn hàng"
): Promise<boolean> {
  const before = await currentStock(tx, variantId);
  if (!before) return false;

  const affected = await tx.$executeRaw`
    UPDATE "Inventory"
    SET "reserved" = "reserved" + ${qty}, "updatedAt" = NOW()
    WHERE "variantId" = ${variantId} AND ("quantity" - "reserved") >= ${qty}
  `;
  if (affected !== 1) return false;

  await tx.inventoryTransaction.create({
    data: {
      variantId,
      type: "RESERVE",
      quantity: -qty,
      beforeQty: before.quantity - before.reserved,
      afterQty: before.quantity - before.reserved - qty,
      note,
      orderId,
    },
  });
  return true;
}

/** Hoàn lại phần đã giữ chỗ (hủy đơn trước khi giao) */
export async function releaseReserved(
  tx: Tx,
  variantId: string,
  qty: number,
  orderId: string,
  note = "Hoàn lại tồn kho đã giữ khi hủy đơn"
): Promise<void> {
  const before = await currentStock(tx, variantId);
  await tx.$executeRaw`
    UPDATE "Inventory"
    SET "reserved" = GREATEST("reserved" - ${qty}, 0), "updatedAt" = NOW()
    WHERE "variantId" = ${variantId}
  `;
  const after = await currentStock(tx, variantId);
  await tx.inventoryTransaction.create({
    data: {
      variantId,
      type: "RELEASE",
      quantity: qty,
      beforeQty: before ? before.quantity - before.reserved : 0,
      afterQty: after ? after.quantity - after.reserved : qty,
      note,
      orderId,
    },
  });
}

/** Chuyển phần giữ chỗ thành bán thật khi giao hàng thành công */
export async function finalizeSale(
  tx: Tx,
  variantId: string,
  qty: number,
  orderId: string,
  note = "Xuất kho bán – đơn giao thành công"
): Promise<boolean> {
  const before = await currentStock(tx, variantId);
  if (!before) return false;
  const affected = await tx.$executeRaw`
    UPDATE "Inventory"
    SET "quantity" = "quantity" - ${qty},
        "reserved" = GREATEST("reserved" - ${qty}, 0),
        "updatedAt" = NOW()
    WHERE "variantId" = ${variantId} AND "quantity" >= ${qty}
  `;
  if (affected !== 1) return false;
  await tx.inventoryTransaction.create({
    data: {
      variantId,
      type: "SALE",
      quantity: -qty,
      beforeQty: before.quantity,
      afterQty: before.quantity - qty,
      note,
      orderId,
    },
  });
  return true;
}

/** Nhập lại kho khi hoàn hàng (đơn đã giao) */
export async function returnStock(
  tx: Tx,
  variantId: string,
  qty: number,
  orderId: string,
  note = "Nhập lại kho do hoàn hàng"
): Promise<void> {
  const before = await currentStock(tx, variantId);
  await tx.$executeRaw`
    UPDATE "Inventory"
    SET "quantity" = "quantity" + ${qty}, "updatedAt" = NOW()
    WHERE "variantId" = ${variantId}
  `;
  await tx.inventoryTransaction.create({
    data: {
      variantId,
      type: "RETURN",
      quantity: qty,
      beforeQty: before?.quantity ?? 0,
      afterQty: (before?.quantity ?? 0) + qty,
      note,
      orderId,
    },
  });
}

export interface AdjustInput {
  variantId: string;
  type: Extract<InventoryTxnType, "IMPORT" | "EXPORT" | "ADJUST" | "STOCKTAKE">;
  quantity: number;
  note?: string;
  createdById?: string;
}

/** Nhập / xuất / điều chỉnh / kiểm kê kho (dùng trong admin) */
export async function adjustInventory(input: AdjustInput) {
  return (async () => {
    // Import động để tránh vòng lặp import
    const { prisma } = await import("@/lib/db");
    return prisma.$transaction(async (tx) => {
      const inv = await tx.inventory.findUnique({ where: { variantId: input.variantId } });
      if (!inv) throw new Error("Không tìm thấy biến thể trong kho");

      const before = inv.quantity;
      let after = before;
      let delta = 0;

      switch (input.type) {
        case "IMPORT":
          delta = Math.abs(input.quantity);
          after = before + delta;
          break;
        case "EXPORT": {
          delta = -Math.abs(input.quantity);
          after = before + delta;
          if (after < inv.reserved) {
            throw new Error(
              `Không thể xuất: tồn sau xuất (${after}) nhỏ hơn số đang giữ cho đơn hàng (${inv.reserved})`
            );
          }
          break;
        }
        case "ADJUST":
          delta = input.quantity;
          after = before + delta;
          if (after < inv.reserved) {
            throw new Error(
              `Không thể điều chỉnh: tồn sau điều chỉnh (${after}) nhỏ hơn số đang giữ (${inv.reserved})`
            );
          }
          break;
        case "STOCKTAKE":
          after = Math.abs(input.quantity);
          if (after < inv.reserved) {
            throw new Error(
              `Không thể kiểm kê: số đếm được (${after}) nhỏ hơn số đang giữ cho đơn hàng (${inv.reserved})`
            );
          }
          delta = after - before;
          break;
      }

      const updated = await tx.inventory.update({
        where: { variantId: input.variantId },
        data: { quantity: after },
      });

      const txn = await tx.inventoryTransaction.create({
        data: {
          variantId: input.variantId,
          type: input.type,
          quantity: delta,
          beforeQty: before,
          afterQty: after,
          note: input.note || null,
          createdById: input.createdById || null,
        },
      });

      return { inventory: updated, transaction: txn, delta };
    });
  })();
}

import { prisma } from "@/lib/db";
import { ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";

/** GET /api/admin/inventory/transactions?variantId=...&type=...&page=... – lịch sử thay đổi tồn kho */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.INVENTORY_VIEW);
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const variantId = searchParams.get("variantId") || undefined;
  const type = searchParams.get("type") || undefined;
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 30)));

  const where = {
    ...(variantId ? { variantId } : {}),
    ...(type ? { type: type as never } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.inventoryTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
        createdBy: { select: { name: true } },
        order: { select: { code: true } },
      },
    }),
    prisma.inventoryTransaction.count({ where }),
  ]);

  return ok({ items, total, page, pages: Math.ceil(total / limit), limit });
}

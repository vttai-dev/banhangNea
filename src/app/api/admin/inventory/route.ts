import { prisma } from "@/lib/db";
import { ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";

/** GET /api/admin/inventory?low=1&q=... – tồn kho theo SKU */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.INVENTORY_VIEW);
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const low = searchParams.get("low") === "1";
  const q = (searchParams.get("q") || "").trim();

  const items = await prisma.productVariant.findMany({
    where: q
      ? {
          OR: [
            { sku: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
            { product: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : undefined,
    orderBy: { sku: "asc" },
    include: {
      product: { select: { id: true, name: true, slug: true, status: true, sku: true } },
      inventory: true,
    },
  });

  const mapped = items.map((v) => {
    const inv = v.inventory;
    const available = Math.max(0, (inv?.quantity ?? 0) - (inv?.reserved ?? 0));
    return {
      variantId: v.id,
      variantSku: v.sku,
      variantName: v.name,
      productId: v.product.id,
      productName: v.product.name,
      productSku: v.product.sku,
      productStatus: v.product.status,
      quantity: inv?.quantity ?? 0,
      reserved: inv?.reserved ?? 0,
      available,
      lowStockThreshold: inv?.lowStockThreshold ?? 0,
      isLow: available <= (inv?.lowStockThreshold ?? 0),
      updatedAt: inv?.updatedAt ?? v.updatedAt,
    };
  });

  return ok({ items: low ? mapped.filter((m) => m.isLow || m.available <= 0) : mapped });
}

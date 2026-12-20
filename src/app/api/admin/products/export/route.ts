import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { productsToCsv } from "@/lib/admin-products";

/** GET /api/admin/products/export – xuất danh sách sản phẩm ra CSV (mở được bằng Excel) */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.PRODUCTS_VIEW);
  if (response) return response;

  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { name: true, slug: true } },
      variants: { select: { inventory: { select: { quantity: true } } } },
    },
  });

  const csv = productsToCsv(products);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nea-products-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

import { fail, getClientIp, ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { duplicateProduct } from "@/lib/admin-products";
import { writeAuditLog } from "@/lib/audit";

/** POST /api/admin/products/[id]/duplicate – nhân bản sản phẩm (bản sao ở dạng nháp) */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PRODUCTS_MANAGE);
  if (response) return response;
  const { id } = await params;

  try {
    const product = await duplicateProduct(id);
    await writeAuditLog({
      userId: session!.user.id,
      action: "product.duplicate",
      entity: "Product",
      entityId: product.id,
      detail: { sourceId: id, name: product.name },
      ip: getClientIp(req),
    });
    return ok({ product, message: "Đã tạo bản sao sản phẩm (dạng nháp)" }, { status: 201 });
  } catch (err) {
    return fail((err as Error).message || "Không nhân bản được sản phẩm", 400);
  }
}

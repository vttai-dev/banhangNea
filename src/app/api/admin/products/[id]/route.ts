import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { productInputSchema } from "@/lib/validation";
import { updateProduct } from "@/lib/admin-products";
import { writeAuditLog } from "@/lib/audit";

/** GET /api/admin/products/[id] – chi tiết sản phẩm để sửa */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireStaff(PERMISSIONS.PRODUCTS_VIEW);
  if (response) return response;
  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: { orderBy: { sortOrder: "asc" }, include: { inventory: true } },
      images: { orderBy: [{ sortOrder: "asc" }, { isPrimary: "desc" }] },
      videos: { orderBy: { sortOrder: "asc" } },
      relatedTo: { select: { relatedId: true } },
    },
  });
  if (!product) return fail("Không tìm thấy sản phẩm", 404);
  return ok({ product: { ...product, relatedIds: product.relatedTo.map((r) => r.relatedId) } });
}

/** PATCH /api/admin/products/[id] – cập nhật sản phẩm */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PRODUCTS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = productInputSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu sản phẩm không hợp lệ", 422);
  }

  try {
    const product = await updateProduct(id, parsed.data, session!.user.id);
    await writeAuditLog({
      userId: session!.user.id,
      action: "product.update",
      entity: "Product",
      entityId: id,
      detail: { name: parsed.data.name, sku: parsed.data.sku },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return ok({ product, message: "Đã cập nhật sản phẩm" });
  } catch (err) {
    return fail((err as Error).message || "Không cập nhật được sản phẩm", 400);
  }
}

/** DELETE /api/admin/products/[id] – xóa sản phẩm (chặn nếu đang có đơn chưa hoàn tất) */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PRODUCTS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const activeOrderItem = await prisma.orderItem.findFirst({
    where: {
      productId: id,
      order: { status: { in: ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED", "PACKING", "SHIPPING"] } },
    },
    select: { id: true },
  });
  if (activeOrderItem) {
    return fail("Sản phẩm đang có đơn hàng chưa hoàn tất, hãy ẩn/ngừng kinh doanh thay vì xóa.", 409);
  }

  const product = await prisma.product.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!product) return fail("Không tìm thấy sản phẩm", 404);

  await prisma.product.delete({ where: { id } });
  await writeAuditLog({
    userId: session!.user.id,
    action: "product.delete",
    entity: "Product",
    entityId: id,
    detail: { name: product.name },
    ip: getClientIp(req),
  });
  return ok({ message: "Đã xóa sản phẩm" });
}

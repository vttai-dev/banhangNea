import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { productInputSchema } from "@/lib/validation";
import { createProduct } from "@/lib/admin-products";
import { writeAuditLog } from "@/lib/audit";
import { publishDueScheduledProducts } from "@/lib/catalog";

/** GET /api/admin/products – danh sách sản phẩm cho quản trị (có giá nhập) */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.PRODUCTS_VIEW);
  if (response) return response;

  await publishDueScheduledProducts().catch(() => undefined);

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)));
  const q = (searchParams.get("q") || "").trim();
  const status = searchParams.get("status") || "";
  const categoryId = searchParams.get("categoryId") || "";

  const where = {
    ...(status ? { status: status as never } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { sku: { contains: q, mode: "insensitive" as const } },
            { searchText: { contains: q.toLowerCase() } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true, thumbUrl: true } },
        variants: { select: { id: true, price: true, salePrice: true, inventory: { select: { quantity: true, reserved: true } } } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return ok({ items, total, page, pages: Math.ceil(total / limit), limit });
}

/** POST /api/admin/products – tạo sản phẩm */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.PRODUCTS_MANAGE);
  if (response) return response;

  const parsed = productInputSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dữ liệu sản phẩm không hợp lệ", 422);
  }

  try {
    const product = await createProduct(parsed.data, session!.user.id);
    await writeAuditLog({
      userId: session!.user.id,
      action: "product.create",
      entity: "Product",
      entityId: product.id,
      detail: { name: product.name, sku: product.sku },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return ok({ product, message: "Đã tạo sản phẩm" }, { status: 201 });
  } catch (err) {
    return fail((err as Error).message || "Không tạo được sản phẩm", 400);
  }
}

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { fail, ok, readJson, requireUser } from "@/lib/api";
import { productCardSelect } from "@/lib/catalog";

/** GET /api/wishlist – danh sách sản phẩm yêu thích của khách đã đăng nhập */
export async function GET() {
  const { session, response } = await requireUser();
  if (response) return response;

  const items = await prisma.wishlistItem.findMany({
    where: { userId: session!.user.id },
    orderBy: { createdAt: "desc" },
    include: { product: { select: productCardSelect } },
  });
  return ok({ items: items.map((i) => i.product), ids: items.map((i) => i.productId) });
}

/** POST /api/wishlist { productId } – thêm/xóa khỏi yêu thích (toggle) */
export async function POST(req: Request) {
  const { session, response } = await requireUser();
  if (response) return response;

  const body = (await readJson(req)) as { productId?: string } | null;
  const productId = body?.productId;
  if (!productId) return fail("Thiếu productId", 422);

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId: session!.user.id, productId } },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return ok({ favorited: false, message: "Đã xóa khỏi sản phẩm yêu thích" });
  }

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) return fail("Sản phẩm không tồn tại", 404);

  await prisma.wishlistItem.create({ data: { userId: session!.user.id, productId } });
  return ok({ favorited: true, message: "Đã thêm vào sản phẩm yêu thích" });
}

/** DELETE /api/wishlist?productId=... */
export async function DELETE(req: Request) {
  const { session, response } = await requireUser();
  if (response) return response;
  const productId = new URL(req.url).searchParams.get("productId");
  if (!productId) return fail("Thiếu productId", 422);

  await prisma.wishlistItem.deleteMany({
    where: { userId: session!.user.id, productId },
  });
  void auth;
  return ok({ message: "Đã xóa khỏi sản phẩm yêu thích" });
}

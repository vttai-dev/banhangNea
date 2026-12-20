import { prisma } from "@/lib/db";
import { auth } from "@/auth";
import { fail, ok, readJson } from "@/lib/api";
import { cartItemSchema, cartUpdateSchema } from "@/lib/validation";
import { summarizeCart } from "@/lib/cart";
import { attachCartCookie, getCartSummaryFromDb, getOrCreateCart, getCartToken } from "@/lib/server-cart";

/** GET /api/cart?coupon=CODE&province=... – lấy giỏ hàng + tổng tiền tính lại ở server */
export async function GET(req: Request) {
  try {
    const session = await auth();
    const { searchParams } = new URL(req.url);
    const { summary } = await getCartSummaryFromDb({
      couponCode: searchParams.get("coupon"),
      province: searchParams.get("province"),
      userId: session?.user?.id ?? null,
    });
    return ok({ summary });
  } catch (err) {
    console.error("[api/cart GET]", (err as Error).message);
    return fail("Không tải được giỏ hàng", 500);
  }
}

/** POST /api/cart { variantId, quantity } – thêm vào giỏ */
export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const parsed = cartItemSchema.safeParse(body);
    if (!parsed.success) return fail("Dữ liệu giỏ hàng không hợp lệ", 422);
    const { variantId, quantity } = parsed.data;

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { select: { status: true, name: true } }, inventory: true },
    });
    if (!variant || !variant.isActive || !["ACTIVE", "OUT_OF_STOCK"].includes(variant.product.status)) {
      return fail("Sản phẩm không còn kinh doanh", 404);
    }
    const available = Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));
    if (available <= 0) return fail("Sản phẩm đã hết hàng", 409);

    const session = await auth();
    const { cart, token, isNew } = await getOrCreateCart(session?.user?.id ?? null);

    const existing = await prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });
    const newQty = Math.min((existing?.quantity ?? 0) + quantity, available);

    await prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      create: { cartId: cart.id, productId: variant.productId, variantId, quantity: newQty },
      update: { quantity: newQty },
    });

    const items = await prisma.cartItem.findMany({ where: { cartId: cart.id } });
    const summary = await summarizeCart({
      items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      userId: session?.user?.id ?? null,
    });

    const res = ok({ summary, message: "Đã thêm vào giỏ hàng" });
    if (isNew) attachCartCookie(res, token);
    return res;
  } catch (err) {
    console.error("[api/cart POST]", (err as Error).message);
    return fail("Không thêm được vào giỏ hàng", 500);
  }
}

/** PATCH /api/cart { variantId, quantity } – cập nhật số lượng (0 = xóa) */
export async function PATCH(req: Request) {
  try {
    const body = await readJson(req);
    const parsed = cartUpdateSchema.safeParse(body);
    if (!parsed.success) return fail("Dữ liệu không hợp lệ", 422);
    const { variantId, quantity } = parsed.data;

    const token = await getCartToken();
    if (!token) return fail("Giỏ hàng trống", 404);
    const cart = await prisma.cart.findUnique({ where: { token } });
    if (!cart) return fail("Giỏ hàng trống", 404);

    if (quantity <= 0) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    } else {
      const variant = await prisma.productVariant.findUnique({
        where: { id: variantId },
        include: { inventory: true },
      });
      if (!variant) return fail("Sản phẩm không tồn tại", 404);
      const available = Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0));
      if (available <= 0) {
        await prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
      } else {
        const qty = Math.min(quantity, available);
        await prisma.cartItem.upsert({
          where: { cartId_variantId: { cartId: cart.id, variantId } },
          create: { cartId: cart.id, productId: variant.productId, variantId, quantity: qty },
          update: { quantity: qty },
        });
      }
    }

    const items = await prisma.cartItem.findMany({ where: { cartId: cart.id } });
    const summary = await summarizeCart({
      items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    });
    return ok({ summary });
  } catch (err) {
    console.error("[api/cart PATCH]", (err as Error).message);
    return fail("Không cập nhật được giỏ hàng", 500);
  }
}

/** DELETE /api/cart?variantId=... (bỏ trống variantId để xóa toàn bộ) */
export async function DELETE(req: Request) {
  try {
    const token = await getCartToken();
    if (!token) return ok({ summary: await summarizeCart({ items: [] }) });
    const cart = await prisma.cart.findUnique({ where: { token } });
    if (!cart) return ok({ summary: await summarizeCart({ items: [] }) });

    const url = new URL(req.url);
    const variantId = url.searchParams.get("variantId");
    if (variantId) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    } else {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }

    const items = await prisma.cartItem.findMany({ where: { cartId: cart.id } });
    const summary = await summarizeCart({
      items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    });
    return ok({ summary });
  } catch (err) {
    console.error("[api/cart DELETE]", (err as Error).message);
    return fail("Không xóa được giỏ hàng", 500);
  }
}

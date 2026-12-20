import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { summarizeCart, type CartSummary, type RawCartItem } from "@/lib/cart";

export const CART_COOKIE = "nea_cart_token";
const ONE_MONTH = 60 * 60 * 24 * 30;

/** Lấy token giỏ hàng từ cookie (không tạo mới) */
export async function getCartToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
}

/** Lấy giỏ hàng hiện tại từ DB theo token cookie */
export async function getOrCreateCart(userId?: string | null) {
  const store = await cookies();
  let token: string | null = store.get(CART_COOKIE)?.value ?? null;

  if (token) {
    const cart = await prisma.cart.findUnique({ where: { token } });
    if (cart) {
      if (userId && !cart.userId) {
        const linked = await prisma.cart.update({ where: { id: cart.id }, data: { userId } });
        return { cart: linked, token, isNew: false };
      }
      return { cart, token, isNew: false };
    }
  }
  token = `c_${crypto.randomUUID()}`;
  const cart = await prisma.cart.create({
    data: { token, userId: userId || null },
  });
  return { cart, token, isNew: true };
}

export function attachCartCookie(response: Response, token: string): Response {
  // Gắn cookie giỏ hàng httpOnly, sameSite=lax, 30 ngày
  const cookie = `${CART_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ONE_MONTH}${
    process.env.NODE_ENV === "production" ? "; Secure" : ""
  }`;
  response.headers.append("Set-Cookie", cookie);
  return response;
}

export async function getCartSummaryFromDb(opts: {
  couponCode?: string | null;
  province?: string | null;
  userId?: string | null;
  phone?: string | null;
}): Promise<{ summary: CartSummary; cartExists: boolean }> {
  const token = await getCartToken();
  if (!token) {
    return {
      summary: await summarizeCart({ items: [], couponCode: opts.couponCode, province: opts.province, userId: opts.userId, phone: opts.phone }),
      cartExists: false,
    };
  }
  const cart = await prisma.cart.findUnique({
    where: { token },
    include: { items: { orderBy: { createdAt: "asc" } } },
  });
  if (!cart) {
    return {
      summary: await summarizeCart({ items: [], couponCode: opts.couponCode, province: opts.province, userId: opts.userId, phone: opts.phone }),
      cartExists: false,
    };
  }
  const items: RawCartItem[] = cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
  const summary = await summarizeCart({
    items,
    couponCode: opts.couponCode,
    province: opts.province,
    userId: opts.userId,
    phone: opts.phone,
  });
  return { summary, cartExists: true };
}

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { reviewSchema } from "@/lib/validation";

/** POST /api/reviews – gửi đánh giá sản phẩm (chờ duyệt) */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`review:${ip}`, 10, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await readJson(req);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Nội dung đánh giá không hợp lệ", 422);
  }

  const session = await auth();
  const product = await prisma.product.findUnique({
    where: { id: parsed.data.productId },
    select: { id: true, status: true },
  });
  if (!product || product.status !== "ACTIVE") return fail("Sản phẩm không tồn tại", 404);

  // Không cho đánh giá trùng liên tiếp quá nhiều trong thời gian ngắn
  const recent = await prisma.review.count({
    where: {
      productId: product.id,
      userId: session?.user?.id ?? undefined,
      customerName: parsed.data.customerName ?? undefined,
      createdAt: { gte: new Date(Date.now() - 10 * 60_000) },
    },
  });
  if (recent >= 3) return fail("Bạn gửi đánh giá quá nhanh, vui lòng thử lại sau", 429);

  const name =
    parsed.data.customerName?.trim() ||
    session?.user?.name ||
    "Khách hàng";

  await prisma.review.create({
    data: {
      productId: product.id,
      userId: session?.user?.id ?? null,
      customerName: name.slice(0, 80),
      rating: parsed.data.rating,
      content: parsed.data.content,
      status: "PENDING",
    },
  });

  return ok(
    { message: "Cảm ơn bạn đã gửi đánh giá! Đánh giá sẽ hiển thị sau khi được duyệt." },
    { status: 201 }
  );
}

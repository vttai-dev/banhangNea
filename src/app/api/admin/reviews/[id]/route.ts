import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  status: z.enum(["PENDING", "APPROVED", "HIDDEN"]).optional(),
  adminReply: z.string().max(1000).nullable().optional(),
});

/** PATCH /api/admin/reviews/[id] – duyệt/ẩn đánh giá, trả lời đánh giá */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.PRODUCTS_VIEW);
  if (response) return response;
  const { id } = await params;

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Dữ liệu không hợp lệ", 422);

  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) return fail("Không tìm thấy đánh giá", 404);

  const review = await prisma.$transaction(async (tx) => {
    const updated = await tx.review.update({
      where: { id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.adminReply !== undefined ? { adminReply: parsed.data.adminReply } : {}),
      },
    });

    // Tính lại điểm trung bình từ các đánh giá đã duyệt
    const agg = await tx.review.aggregate({
      where: { productId: updated.productId, status: "APPROVED" },
      _avg: { rating: true },
      _count: { id: true },
    });
    await tx.product.update({
      where: { id: updated.productId },
      data: {
        ratingAvg: agg._avg.rating ?? 0,
        ratingCount: agg._count.id,
      },
    });
    return updated;
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "review.update",
    entity: "Review",
    entityId: id,
    detail: { status: review.status, productId: review.productId },
    ip: getClientIp(req),
  });

  return ok({ review, message: "Đã cập nhật đánh giá" });
}

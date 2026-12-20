import { prisma } from "@/lib/db";
import { ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";

/** GET /api/admin/reviews?status=PENDING */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.PRODUCTS_VIEW);
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "";

  const reviews = await prisma.review.findMany({
    where: status ? { status: status as never } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { product: { select: { id: true, name: true, slug: true } } },
  });
  return ok({ reviews });
}

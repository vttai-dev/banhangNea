import { prisma } from "@/lib/db";
import { ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";

/** GET /api/admin/customers?q= */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.CUSTOMERS_VIEW);
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  const customers = await prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: [{ totalSpent: "desc" }, { createdAt: "desc" }],
    take: 200,
  });

  return ok({ items: customers });
}

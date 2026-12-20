import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const noteSchema = z.object({
  notes: z.string().max(2000),
});

/** PATCH /api/admin/customers/[id] – ghi chú chăm sóc khách hàng */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireStaff(PERMISSIONS.CUSTOMERS_MANAGE);
  if (response) return response;
  const { id } = await params;

  const parsed = noteSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Ghi chú không hợp lệ", 422);

  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) return fail("Không tìm thấy khách hàng", 404);

  const customer = await prisma.customer.update({
    where: { id },
    data: { notes: parsed.data.notes },
  });

  await writeAuditLog({
    userId: session!.user.id,
    action: "customer.note",
    entity: "Customer",
    entityId: id,
    ip: getClientIp(req),
  });

  return ok({ customer, message: "Đã lưu ghi chú" });
}

/** GET /api/admin/customers/[id] – chi tiết khách + lịch sử mua hàng */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireStaff(PERMISSIONS.CUSTOMERS_VIEW);
  if (response) return response;
  const { id } = await params;

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, code: true, status: true, paymentStatus: true, total: true, createdAt: true },
      },
      addresses: true,
    },
  });
  if (!customer) return fail("Không tìm thấy khách hàng", 404);
  return ok({ customer });
}

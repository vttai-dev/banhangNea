import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, ok, readJson, requireUser } from "@/lib/api";

const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^(0|\+84)\d{9,10}$/, "Số điện thoại không hợp lệ"),
  province: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  ward: z.string().trim().min(1).max(100),
  addressLine: z.string().trim().min(3).max(200),
  isDefault: z.boolean().optional(),
});

export async function GET() {
  const { session, response } = await requireUser();
  if (response) return response;
  const addresses = await prisma.address.findMany({
    where: { userId: session!.user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return ok({ addresses });
}

export async function POST(req: Request) {
  const { session, response } = await requireUser();
  if (response) return response;

  const parsed = addressSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Địa chỉ không hợp lệ", 422);

  const data = parsed.data;
  const address = await prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId: session!.user.id } });
    const makeDefault = data.isDefault || count === 0;
    if (makeDefault) {
      await tx.address.updateMany({ where: { userId: session!.user.id }, data: { isDefault: false } });
    }
    return tx.address.create({
      data: {
        userId: session!.user.id,
        fullName: data.fullName,
        phone: data.phone,
        province: data.province,
        district: data.district,
        ward: data.ward,
        addressLine: data.addressLine,
        isDefault: makeDefault,
      },
    });
  });

  return ok({ address, message: "Đã lưu địa chỉ" }, { status: 201 });
}

export async function DELETE(req: Request) {
  const { session, response } = await requireUser();
  if (response) return response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("Thiếu id địa chỉ", 422);
  const res = await prisma.address.deleteMany({ where: { id, userId: session!.user.id } });
  if (res.count === 0) return fail("Không tìm thấy địa chỉ", 404);
  return ok({ message: "Đã xóa địa chỉ" });
}

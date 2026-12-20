import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { slugify } from "@/lib/utils";

const brandSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).max(120).optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.PRODUCTS_VIEW);
  if (response) return response;
  const brands = await prisma.brand.findMany({ orderBy: { name: "asc" } });
  return ok({ brands });
}

export async function POST(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.CATEGORIES_MANAGE);
  if (response) return response;
  const parsed = brandSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Dữ liệu thương hiệu không hợp lệ", 422);

  const slug = parsed.data.slug || slugify(parsed.data.name);
  const dup = await prisma.brand.findUnique({ where: { slug } });
  if (dup) return fail("Thương hiệu đã tồn tại", 409);

  const brand = await prisma.brand.create({
    data: { name: parsed.data.name, slug, isActive: parsed.data.isActive ?? true },
  });
  return ok({ brand }, { status: 201 });
}

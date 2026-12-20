import { fail, getClientIp, ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { importProductsFromCsv } from "@/lib/admin-products";
import { writeAuditLog } from "@/lib/audit";

/** POST /api/admin/products/import – import CSV (multipart file hoặc body text/csv) */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.PRODUCTS_MANAGE);
  if (response) return response;

  let csvText = "";
  const contentType = req.headers.get("content-type") || "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!file || typeof file === "string") return fail("Thiếu file CSV", 422);
      if (file.size > 2 * 1024 * 1024) return fail("File CSV tối đa 2MB", 413);
      csvText = await file.text();
    } else if (contentType.includes("application/json")) {
      const body = (await req.json()) as { csv?: string };
      csvText = body.csv || "";
    } else {
      csvText = await req.text();
    }
  } catch {
    return fail("Không đọc được dữ liệu CSV", 400);
  }

  if (!csvText.trim()) return fail("Nội dung CSV trống", 422);

  const result = await importProductsFromCsv(csvText, session!.user.id);
  await writeAuditLog({
    userId: session!.user.id,
    action: "product.import",
    entity: "Product",
    detail: { created: result.created, failed: result.failed },
    ip: getClientIp(req),
  });

  return ok(result);
}

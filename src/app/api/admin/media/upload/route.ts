import { fail, getClientIp, ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { processAndSaveImage, processAndSaveVideo } from "@/lib/media";
import { getGeneralSettings } from "@/lib/settings";
import { writeAuditLog } from "@/lib/audit";

export const runtime = "nodejs";

const MAX_IMAGES_PER_REQUEST = 20;
const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024; // ảnh gốc tối đa 20MB trước khi tối ưu

/**
 * POST /api/admin/media/upload (multipart/form-data)
 * fields: files (nhiều file), kind = "product" | "banner" | "video" | "general"
 * Ảnh JPEG/PNG/WebP → tối ưu WebP nhiều kích thước (< 2MB). Video MP4/WebM → lưu + tạo poster.
 */
export async function POST(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.MEDIA_MANAGE);
  if (response) return response;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Dữ liệu upload không hợp lệ", 400);
  }

  const kind = String(form.get("kind") || "product");
  const prefixMap: Record<string, string> = {
    product: "products",
    banner: "banners",
    video: "videos",
    general: "misc",
  };
  const prefix = prefixMap[kind] || "misc";

  const files = form.getAll("files").filter((f): f is File => typeof f !== "string");
  if (files.length === 0) return fail("Chưa chọn tệp nào", 422);
  if (kind !== "video" && files.length > MAX_IMAGES_PER_REQUEST) {
    return fail(`Tối đa ${MAX_IMAGES_PER_REQUEST} ảnh mỗi lần upload`, 422);
  }

  const general = await getGeneralSettings();
  const maxVideoBytes = (general.maxVideoMb || 30) * 1024 * 1024;

  const results: Record<string, unknown>[] = [];
  const errors: { filename: string; message: string }[] = [];

  for (const file of files) {
    const filename = file.name || "unknown";
    try {
      if (file.size === 0) throw new Error("Tệp rỗng");
      const buffer = Buffer.from(await file.arrayBuffer());

      if (file.type.startsWith("video/") || kind === "video") {
        if (file.size > maxVideoBytes) {
          throw new Error(`Video vượt quá ${general.maxVideoMb || 30} MB`);
        }
        const processed = await processAndSaveVideo(buffer, { prefix: "videos", maxBytesMb: general.maxVideoMb });
        results.push({
          kind: "video",
          url: processed.url,
          thumbnailUrl: processed.thumbnailUrl,
          sizeBytes: processed.sizeBytes,
          filename,
        });
      } else {
        if (file.size > MAX_RAW_IMAGE_BYTES) throw new Error("Ảnh gốc tối đa 20MB");
        const processed = await processAndSaveImage(buffer, { prefix, maxBytesMb: general.maxImageMb });
        results.push({
          kind: "image",
          ...processed,
          filename,
        });
      }
    } catch (err) {
      errors.push({ filename, message: (err as Error).message || "Không xử lý được tệp" });
    }
  }

  if (results.length > 0) {
    await writeAuditLog({
      userId: session!.user.id,
      action: "media.upload",
      entity: "Media",
      detail: { kind, uploaded: results.length, failed: errors.length },
      ip: getClientIp(req),
    });
  }

  if (results.length === 0) {
    return fail(errors[0]?.message || "Không upload được tệp nào", 422, { errors });
  }

  return ok({ items: results, errors, message: `Đã upload ${results.length} tệp` }, { status: 201 });
}

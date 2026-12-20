import fs from "fs/promises";
import path from "path";
import { fail, getClientIp, ok, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { deleteMediaByUrl, isManagedMediaUrl } from "@/lib/media";
import { getStorage } from "@/lib/storage";
import { getUploadRoot } from "@/lib/storage";
import { writeAuditLog } from "@/lib/audit";

/** GET /api/admin/media – liệt kê tệp đã upload (chỉ driver local; S3 xem trên bucket) */
export async function GET(req: Request) {
  const { response } = await requireStaff(PERMISSIONS.MEDIA_MANAGE);
  if (response) return response;

  const storage = getStorage();
  if (storage.driver !== "local") {
    return ok({ items: [], driver: "s3", note: "Đang dùng S3-compatible storage – xem tệp trên bucket." });
  }

  const root = getUploadRoot();
  const { searchParams } = new URL(req.url);
  const folder = (searchParams.get("folder") || "").replace(/[^a-z0-9_-]/gi, "");

  const baseDir = folder ? path.join(root, folder) : root;
  if (!baseDir.startsWith(root)) return fail("Thư mục không hợp lệ", 400);

  const items: { url: string; name: string; folder: string; sizeBytes: number; modifiedAt: Date; kind: string }[] = [];

  async function walk(dir: string, rel: string, depth: number) {
    if (depth > 3) return;
    let entries: import("fs").Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(full, relPath, depth + 1);
      } else {
        const stat = await fs.stat(full);
        const ext = path.extname(entry.name).toLowerCase();
        items.push({
          url: storage.publicUrl(relPath),
          name: entry.name,
          folder: rel || "uploads",
          sizeBytes: stat.size,
          modifiedAt: stat.mtime,
          kind: [".mp4", ".webm"].includes(ext) ? "video" : "image",
        });
      }
    }
  }

  await walk(baseDir, folder, 0);
  items.sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());

  return ok({ items: items.slice(0, 300), driver: "local" });
}

/** DELETE /api/admin/media?url=... – xóa tệp media do hệ thống quản lý */
export async function DELETE(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.MEDIA_MANAGE);
  if (response) return response;

  const url = new URL(req.url).searchParams.get("url") || "";
  if (!isManagedMediaUrl(url)) {
    return fail("Chỉ được xóa tệp media do hệ thống quản lý", 400);
  }

  // Không cho xóa ảnh đang được dùng làm ảnh sản phẩm / banner / minh chứng
  const [img, banner, proof] = await Promise.all([
    countImageRefs(url),
    countBannerRefs(url),
    countProofRefs(url),
  ]);
  if (img + banner + proof > 0) {
    return fail("Tệp đang được sử dụng, hãy gỡ khỏi sản phẩm/banner trước khi xóa", 409);
  }

  await deleteMediaByUrl(url);
  await writeAuditLog({
    userId: session!.user.id,
    action: "media.delete",
    entity: "Media",
    detail: { url },
    ip: getClientIp(req),
  });
  return ok({ message: "Đã xóa tệp" });
}

async function countImageRefs(url: string): Promise<number> {
  const { prisma } = await import("@/lib/db");
  return prisma.productImage.count({
    where: { OR: [{ url }, { thumbUrl: url }, { smUrl: url }, { mdUrl: url }, { lgUrl: url }] },
  });
}
async function countBannerRefs(url: string): Promise<number> {
  const { prisma } = await import("@/lib/db");
  return prisma.banner.count({ where: { imageUrl: url } });
}
async function countProofRefs(url: string): Promise<number> {
  const { prisma } = await import("@/lib/db");
  return prisma.payment.count({ where: { proofImageUrl: url } });
}

import fs from "fs/promises";
import path from "path";

/**
 * Storage Adapter:
 * - local: lưu vào thư mục uploads (mặc định public/uploads) ở môi trường phát triển.
 * - s3: lưu lên S3-compatible Object Storage (MinIO, R2, AWS S3, ...) khi triển khai production.
 */
export interface StorageAdapter {
  driver: "local" | "s3";
  /** Lưu file, trả về URL công khai */
  save(data: Buffer, key: string, contentType: string): Promise<string>;
  /** Xóa file theo key */
  delete(key: string): Promise<void>;
  /** URL công khai của key */
  publicUrl(key: string): string;
}

function sanitizeKey(key: string): string {
  const clean = key.replace(/\\/g, "/").replace(/\.\./g, "").replace(/^\/+/, "");
  if (!clean || clean.includes("\0")) throw new Error("Đường dẫn lưu trữ không hợp lệ");
  return clean;
}

export function getUploadRoot(): string {
  const dir = process.env.UPLOAD_DIR || "public/uploads";
  return path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
}

class LocalStorageAdapter implements StorageAdapter {
  driver = "local" as const;

  publicUrl(key: string): string {
    // public/uploads được phục vụ tại /uploads/*
    const dir = process.env.UPLOAD_DIR || "public/uploads";
    const prefix = dir.startsWith("public/") ? `/${dir.slice("public/".length)}` : "/uploads";
    return `${prefix}/${sanitizeKey(key)}`;
  }

  async save(data: Buffer, key: string, _contentType: string): Promise<string> {
    const safeKey = sanitizeKey(key);
    const root = getUploadRoot();
    const target = path.join(root, safeKey);
    if (!target.startsWith(root)) throw new Error("Đường dẫn lưu trữ không hợp lệ");
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data);
    return this.publicUrl(safeKey);
  }

  async delete(key: string): Promise<void> {
    const safeKey = sanitizeKey(key);
    const root = getUploadRoot();
    const target = path.join(root, safeKey);
    if (!target.startsWith(root)) return;
    await fs.unlink(target).catch(() => undefined);
  }
}

class S3StorageAdapter implements StorageAdapter {
  driver = "s3" as const;
  private bucket = process.env.S3_BUCKET || "";
  private publicBase = (process.env.S3_PUBLIC_URL || process.env.S3_ENDPOINT || "").replace(/\/$/, "");
  private clientPromise: Promise<import("@aws-sdk/client-s3").S3Client> | null = null;

  private async client() {
    if (!this.clientPromise) {
      this.clientPromise = import("@aws-sdk/client-s3").then(({ S3Client }) => {
        return new S3Client({
          region: process.env.S3_REGION || "auto",
          endpoint: process.env.S3_ENDPOINT || undefined,
          forcePathStyle: !!process.env.S3_ENDPOINT,
          credentials: {
            accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
            secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
          },
        });
      });
    }
    return this.clientPromise;
  }

  publicUrl(key: string): string {
    return `${this.publicBase}/${this.bucket}/${sanitizeKey(key)}`;
  }

  async save(data: Buffer, key: string, contentType: string): Promise<string> {
    const safeKey = sanitizeKey(key);
    if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
      throw new Error("Thiếu cấu hình S3 (S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY)");
    }
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const client = await this.client();
    await client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
        Body: data,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
    return this.publicUrl(safeKey);
  }

  async delete(key: string): Promise<void> {
    try {
      const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
      const client = await this.client();
      await client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: sanitizeKey(key) }));
    } catch {
      // bỏ qua lỗi xóa
    }
  }
}

export function getStorage(): StorageAdapter {
  if (process.env.STORAGE_DRIVER === "s3") return new S3StorageAdapter();
  return new LocalStorageAdapter();
}

/** Lấy key từ URL công khai (để xóa file) */
export function keyFromUrl(url: string): string | null {
  if (!url) return null;
  const localPrefixes = ["/uploads/", "/api/uploads/"];
  for (const p of localPrefixes) {
    if (url.startsWith(p)) return url.slice(p.length);
  }
  const publicBase = (process.env.S3_PUBLIC_URL || "").replace(/\/$/, "");
  const bucket = process.env.S3_BUCKET || "";
  if (publicBase && url.startsWith(`${publicBase}/${bucket}/`)) {
    return url.slice(`${publicBase}/${bucket}/`.length);
  }
  return null;
}

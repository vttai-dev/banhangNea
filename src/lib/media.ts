import { randomUUID } from "crypto";
import { execFile } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { promisify } from "util";
import sharp from "sharp";
import { getStorage, keyFromUrl } from "@/lib/storage";
import { getGeneralSettings } from "@/lib/settings";

const execFileAsync = promisify(execFile);

/* ─────────────────────────── Kiểm tra nội dung tệp ─────────────────────────── */

export function detectImageType(buf: Buffer): "jpeg" | "png" | "webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

export function detectVideoType(buf: Buffer): "mp4" | "webm" | null {
  if (buf.length < 12) return null;
  // MP4/MOV: box "ftyp" ở offset 4
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("ascii");
    if (/^(isom|iso2|mp41|mp42|avc1|M4V |qt  )/.test(brand)) return "mp4";
    return "mp4";
  }
  // WebM: EBML header 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "webm";
  return null;
}

/* ─────────────────────────── Ảnh ─────────────────────────── */

export interface ProcessedImage {
  url: string;
  thumbUrl: string;
  smUrl: string;
  mdUrl: string;
  lgUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  /** Ảnh blur siêu nhỏ (data URI ~ vài trăm byte) để placeholder khi lazy load */
  lqip: string;
  format: "webp";
}

const SIZES = [
  { name: "thumb", width: 400 },
  { name: "sm", width: 640 },
  { name: "md", width: 1000 },
  { name: "lg", width: 1600 },
] as const;

/**
 * Tối ưu ảnh: xoay theo EXIF, resize nhiều kích thước, chuyển WebP,
 * siết chất lượng để ảnh thành phẩm luôn dưới giới hạn (mặc định 2MB).
 */
export async function processAndSaveImage(
  buffer: Buffer,
  opts: { prefix: string; maxBytesMb?: number }
): Promise<ProcessedImage> {
  const type = detectImageType(buffer);
  if (!type) throw new Error("Tệp không phải ảnh JPEG, PNG hoặc WebP hợp lệ");

  const general = await getGeneralSettings();
  const maxBytes = Math.round((opts.maxBytesMb ?? general.maxImageMb ?? 2) * 1024 * 1024);

  // Đọc metadata để kiểm tra kích thước thực
  const meta = await sharp(buffer).metadata();
  if (!meta.width || !meta.height) throw new Error("Không đọc được kích thước ảnh");
  if (meta.width > 12000 || meta.height > 12000) throw new Error("Ảnh quá lớn (tối đa 12000px)");

  const id = randomUUID();
  const storage = getStorage();
  const urls: Record<string, string> = {};
  let finalWidth = 0;
  let finalHeight = 0;
  let finalSize = 0;

  for (const size of SIZES) {
    let quality = 82;
    let width: number = size.width;

    // Nếu ảnh gốc nhỏ hơn kích thước đích thì giữ nguyên kích thước gốc (không phóng to)
    let output = await sharp(buffer)
      .rotate()
      .resize({ width, withoutEnlargement: true, fit: "inside" })
      .webp({ quality, effort: 4 })
      .toBuffer();

    // Siết dung lượng dưới giới hạn: giảm dần chất lượng, nếu vẫn quá lớn thì giảm kích thước
    let guard = 0;
    while (output.length > maxBytes && guard < 12) {
      guard++;
      if (quality > 55) {
        quality -= 8;
      } else {
        width = Math.round(width * 0.85);
      }
      output = await sharp(buffer)
        .rotate()
        .resize({ width, withoutEnlargement: true, fit: "inside" })
        .webp({ quality: Math.max(40, quality), effort: 4 })
        .toBuffer();
    }
    if (output.length > maxBytes) {
      throw new Error("Không thể nén ảnh xuống dưới giới hạn dung lượng cho phép");
    }

    const key = `${opts.prefix}/${id}-${size.name}.webp`;
    urls[size.name] = await storage.save(output, key, "image/webp");

    if (size.name === "lg" || size.name === "md") {
      const outMeta = await sharp(output).metadata();
      finalWidth = outMeta.width ?? meta.width;
      finalHeight = outMeta.height ?? meta.height;
      finalSize = output.length;
    }
  }

  // LQIP: ảnh 20px blur nhỏ gọn
  let lqip = "";
  try {
    const tiny = await sharp(buffer)
      .rotate()
      .resize({ width: 20 })
      .blur(1.2)
      .webp({ quality: 35 })
      .toBuffer();
    lqip = `data:image/webp;base64,${tiny.toString("base64")}`;
  } catch {
    lqip = "";
  }

  // Chọn ảnh chính: md nếu ảnh gốc <= 1000px, ngược lại lg
  const mainUrl = meta.width <= 1000 ? urls.md : urls.lg;

  return {
    url: mainUrl,
    thumbUrl: urls.thumb,
    smUrl: urls.sm,
    mdUrl: urls.md,
    lgUrl: urls.lg,
    width: finalWidth,
    height: finalHeight,
    sizeBytes: finalSize,
    lqip,
    format: "webp",
  };
}

/* ─────────────────────────── Video ─────────────────────────── */

export interface ProcessedVideo {
  url: string;
  thumbnailUrl: string | null;
  sizeBytes: number;
  format: "mp4" | "webm";
}

async function makeVideoThumbnail(buffer: Buffer, ext: string): Promise<{ buffer: Buffer; mime: string } | null> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "nea-video-"));
  const inputPath = path.join(tmpDir, `input.${ext}`);
  try {
    await fs.writeFile(inputPath, buffer);
    const out = await execFileAsync(
      "ffmpeg",
      [
        "-ss", "00:00:00.5",
        "-i", inputPath,
        "-frames:v", "1",
        "-vf", "scale=640:-2:force_original_aspect_ratio=decrease",
        "-f", "image2pipe",
        "-vcodec", "webp",
        "-q:v", "78",
        "pipe:1",
      ],
      { maxBuffer: 8 * 1024 * 1024, timeout: 30_000 }
    );
    const buf = Buffer.isBuffer(out.stdout) ? out.stdout : Buffer.from(out.stdout as unknown as ArrayBuffer);
    if (buf.length > 0) return { buffer: buf, mime: "image/webp" };
    return null;
  } catch {
    return null;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function processAndSaveVideo(
  buffer: Buffer,
  opts: { prefix: string; maxBytesMb?: number }
): Promise<ProcessedVideo> {
  const type = detectVideoType(buffer);
  if (!type) throw new Error("Tệp không phải video MP4 hoặc WebM hợp lệ");

  const general = await getGeneralSettings();
  const maxBytes = Math.round((opts.maxBytesMb ?? general.maxVideoMb ?? 30) * 1024 * 1024);
  if (buffer.length > maxBytes) {
    throw new Error(
      `Video vượt quá dung lượng cho phép (${(maxBytes / 1024 / 1024).toFixed(0)} MB)`
    );
  }

  const id = randomUUID();
  const storage = getStorage();
  const key = `${opts.prefix}/${id}.${type}`;
  const mime = type === "mp4" ? "video/mp4" : "video/webm";
  const url = await storage.save(buffer, key, mime);

  // Tạo thumbnail bằng ffmpeg (nếu có), bỏ qua nếu thất bại
  let thumbnailUrl: string | null = null;
  const thumb = await makeVideoThumbnail(buffer, type);
  if (thumb) {
    try {
      thumbnailUrl = await storage.save(thumb.buffer, `${opts.prefix}/${id}-poster.webp`, thumb.mime);
    } catch {
      thumbnailUrl = null;
    }
  }

  return { url, thumbnailUrl, sizeBytes: buffer.length, format: type };
}

/* ─────────────────────────── Xóa media ─────────────────────────── */

export async function deleteMediaByUrl(url: string): Promise<void> {
  const key = keyFromUrl(url);
  if (!key) return;
  await getStorage().delete(key);
}

/** Kiểm tra URL thuộc media do hệ thống quản lý (tránh xóa tài nguyên ngoài) */
export function isManagedMediaUrl(url: string): boolean {
  if (!url) return false;
  return (
    url.startsWith("/uploads/") ||
    url.startsWith("/api/uploads/") ||
    (!!process.env.S3_PUBLIC_URL && url.startsWith(process.env.S3_PUBLIC_URL))
  );
}

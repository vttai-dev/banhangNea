import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok } from "@/lib/api";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";

const MAX_BYTES = 5 * 1024 * 1024; // minh chứng tối đa 5MB
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * POST /api/orders/payment-proof (multipart: orderCode, phone, file)
 * Khách gửi minh chứng chuyển khoản. Ảnh được kiểm tra magic bytes, chuyển WebP và lưu ngoài DB.
 */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = rateLimit(`proof:${ip}`, 10, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Dữ liệu gửi lên không hợp lệ", 400);
  }

  const orderCode = String(form.get("orderCode") || "").trim().toUpperCase();
  const phone = String(form.get("phone") || "").replace(/\s+/g, "");
  const file = form.get("file");

  if (!orderCode || !phone) return fail("Thiếu mã đơn hàng hoặc số điện thoại", 422);
  if (!file || typeof file === "string") return fail("Thiếu file minh chứng", 422);
  if (file.size > MAX_BYTES) return fail("Ảnh minh chứng tối đa 5MB", 413);
  if (!ALLOWED.has(file.type)) return fail("Chỉ hỗ trợ ảnh JPEG, PNG, WebP", 415);

  const order = await prisma.order.findUnique({
    where: { code: orderCode },
    include: { payment: true },
  });
  if (!order || order.shippingPhone.replace(/\s+/g, "") !== phone) {
    return fail("Không tìm thấy đơn hàng hoặc số điện thoại không khớp", 404);
  }
  if (!order.payment || order.payment.method !== "BANK_TRANSFER") {
    return fail("Đơn hàng này không sử dụng phương thức chuyển khoản ngân hàng", 400);
  }
  if (order.status === "CANCELLED" || order.paymentStatus === "PAID") {
    return fail("Đơn hàng đã hủy hoặc đã được xác nhận thanh toán", 409);
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  // Kiểm tra magic bytes (chống giả mạo Content-Type)
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  if (!isJpeg && !isPng && !isWebp) return fail("Nội dung tệp không phải ảnh hợp lệ", 415);

  try {
    const webp = await sharp(buffer)
      .rotate()
      .resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const dir = path.join(process.cwd(), "public", "uploads", "payments");
    await fs.mkdir(dir, { recursive: true });
    const filename = `proof-${randomUUID()}.webp`;
    await fs.writeFile(path.join(dir, filename), webp);

    const url = `/uploads/payments/${filename}`;
    await prisma.payment.update({
      where: { id: order.payment.id },
      data: { proofImageUrl: url },
    });

    return ok({
      message: "Đã gửi minh chứng thanh toán. Cửa hàng sẽ đối chiếu và xác nhận sớm.",
      url,
    });
  } catch (err) {
    console.error("[payment-proof]", (err as Error).message);
    return fail("Không xử lý được ảnh minh chứng", 500);
  }
}

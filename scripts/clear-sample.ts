/* eslint-disable no-console */
/**
 * Xóa toàn bộ dữ liệu mẫu (isSample = true) để đưa website vào kinh doanh thực tế.
 * KHÔNG xóa: tài khoản quản trị/nhân viên, roles, permissions, cài đặt.
 * Chạy: npm run db:clear-sample
 */
import { prisma } from "../src/lib/db";
import { deleteMediaByUrl } from "../src/lib/media";

try {
  process.loadEnvFile?.(".env");
} catch {
  /* bỏ qua */
}

async function main() {
  console.log("════════ XÓA DỮ LIỆU MẪU ════════");

  // Thu thập file media của dữ liệu mẫu để xóa khỏi ổ đĩa sau khi xóa DB
  const [images, videos, banners] = await Promise.all([
    prisma.productImage.findMany({ where: { isSample: true }, select: { url: true, thumbUrl: true, smUrl: true, mdUrl: true, lgUrl: true } }),
    prisma.productVideo.findMany({ where: { isSample: true }, select: { url: true, thumbnailUrl: true } }),
    prisma.banner.findMany({ where: { isSample: true }, select: { imageUrl: true } }),
  ]);
  const mediaUrls = new Set<string>();
  for (const i of images) [i.url, i.thumbUrl, i.smUrl, i.mdUrl, i.lgUrl].forEach((u) => u && mediaUrls.add(u));
  for (const v of videos) [v.url, v.thumbnailUrl].forEach((u) => u && mediaUrls.add(u));
  for (const b of banners) b.imageUrl && mediaUrls.add(b.imageUrl);

  const sampleOrders = await prisma.order.count({ where: { isSample: true } });

  // Xóa theo thứ tự phụ thuộc
  await prisma.order.deleteMany({ where: { isSample: true } }); // cascade: OrderItem, StatusHistory, Payment, Transactions, Shipping
  await prisma.customer.deleteMany({ where: { isSample: true } });
  await prisma.review.deleteMany({ where: { isSample: true } });
  await prisma.coupon.deleteMany({ where: { isSample: true } });
  await prisma.promotion.deleteMany({ where: { isSample: true } }); // cascade tiers/products/categories
  await prisma.promotionTier.deleteMany({ where: { isSample: true } });
  await prisma.banner.deleteMany({ where: { isSample: true } });
  const deletedProducts = await prisma.product.deleteMany({ where: { isSample: true } }); // cascade variants, inventory, images, videos, txns

  // Tài khoản khách hàng mẫu
  await prisma.user.deleteMany({ where: { email: "khachhang@nea.local", role: { name: "CUSTOMER" } } });

  // Xóa file media mẫu
  let deletedFiles = 0;
  for (const url of mediaUrls) {
    try {
      await deleteMediaByUrl(url);
      deletedFiles++;
    } catch {
      /* bỏ qua lỗi xóa file */
    }
  }

  // Xóa các thư mục rỗng trong public/uploads
  const fs = await import("fs/promises");
  const path = await import("path");
  const root = path.join(process.cwd(), process.env.UPLOAD_DIR || "public/uploads");
  for (const folder of ["products", "videos", "banners"]) {
    try {
      const dir = path.join(root, folder);
      const files = await fs.readdir(dir);
      if (files.length === 0) await fs.rmdir(dir);
    } catch {
      /* bỏ qua */
    }
  }

  console.log(`  ✓ Đã xóa ${deletedProducts.count} sản phẩm mẫu, ${sampleOrders} đơn mẫu, ${mediaUrls.size} tệp media (đã xóa ${deletedFiles} tệp).`);
  console.log("  ✓ Giữ nguyên tài khoản nhân viên/quản trị, phân quyền và cài đặt.");
  console.log("════════ HOÀN TẤT ════════");
}

main()
  .catch((err) => {
    console.error("LỖI XÓA DỮ LIỆU MẪU:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

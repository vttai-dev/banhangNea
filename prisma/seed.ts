/* eslint-disable no-console */
/**
 * Seed dữ liệu mẫu NEA Stationery.
 * - Tạo roles/permissions, tài khoản quản trị & nhân viên (mật khẩu lấy từ env),
 *   50 sản phẩm tiếng Việt kèm biến thể, ~160 ảnh placeholder sinh cục bộ bằng Sharp,
 *   vài video MP4 nhỏ sinh bằng FFmpeg, banner, mã giảm giá, khuyến mãi, tier,
 *   đánh giá và 8 đơn hàng mẫu ở nhiều trạng thái.
 * - Mọi bản ghi mẫu đều gắn isSample = true. Chạy `npm run db:clear-sample` để xóa sạch.
 * - Chạy lại seed khi đã có dữ liệu mẫu: chỉ đồng bộ roles/users/cài đặt, bỏ qua phần catalog.
 */
import { execFile } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { promisify } from "util";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { prisma } from "../src/lib/db";
import { ALL_PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS, type RoleName } from "../src/lib/rbac";
import { createProduct } from "../src/lib/admin-products";
import { processAndSaveImage, processAndSaveVideo } from "../src/lib/media";
import { createOrder, updateOrderStatus, confirmPayment, cancelOrder } from "../src/lib/orders";
import {
  DEFAULT_BANK,
  DEFAULT_GENERAL,
  DEFAULT_PAYMENT,
  DEFAULT_SHIPPING,
  DEFAULT_STORE,
  setSetting,
} from "../src/lib/settings";
import { slugify } from "../src/lib/utils";

// Nạp biến môi trường từ .env (Node >= 20.12)
try {
  process.loadEnvFile?.(".env");
} catch {
  /* bỏ qua nếu không có file .env */
}

const execFileAsync = promisify(execFile);

/* ─────────────────────────── Helpers ảnh placeholder ─────────────────────────── */

function escXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function wrapText(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) {
      cur = (cur + " " + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

async function makeSquarePng(opts: { title: string; subtitle: string; bg1: string; bg2: string; accent: string; width?: number; height?: number }): Promise<Buffer> {
  const W = opts.width ?? 1000;
  const H = opts.height ?? 1000;
  const titleLines = wrapText(opts.title, W > 1200 ? 34 : 20, 2);
  const titleSize = titleLines.some((l) => l.length > 16) ? 40 : 50;
  const baseY = H * 0.56;
  const titleSvg = titleLines
    .map((line, i) => `<text x="${W / 2}" y="${baseY + i * (titleSize + 10)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${titleSize}" font-weight="700" fill="#3D3730">${escXml(line)}</text>`)
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${opts.bg1}"/>
      <stop offset="1" stop-color="${opts.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <circle cx="${W * 0.82}" cy="${H * 0.16}" r="${H * 0.22}" fill="${opts.accent}" opacity="0.32"/>
  <circle cx="${W * 0.14}" cy="${H * 0.86}" r="${H * 0.26}" fill="${opts.accent}" opacity="0.28"/>
  <circle cx="${W * 0.2}" cy="${H * 0.2}" r="${H * 0.05}" fill="#ffffff" opacity="0.55"/>
  <rect x="${W * 0.24}" y="${H * 0.24}" width="${W * 0.52}" height="${H * 0.42}" rx="${W * 0.05}" fill="#ffffff" opacity="0.72"/>
  <rect x="${W * 0.29}" y="${H * 0.29}" width="${W * 0.42}" height="${H * 0.32}" rx="${W * 0.035}" fill="${opts.accent}" opacity="0.42"/>
  <circle cx="${W * 0.5}" cy="${H * 0.45}" r="${H * 0.075}" fill="#ffffff" opacity="0.85"/>
  <text x="${W / 2}" y="${H * 0.13}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${W > 1200 ? 26 : 22}" letter-spacing="6" fill="#7C746A">NEA STATIONERY</text>
  ${titleSvg}
  <text x="${W / 2}" y="${baseY + titleLines.length * (titleSize + 10) + 26}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="24" fill="#7C746A">${escXml(opts.subtitle)}</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/* ─────────────────────────── Dữ liệu catalog 50 sản phẩm ─────────────────────────── */

const PALETTE = [
  { name: "Hồng pastel", bg1: "#FBF1EE", bg2: "#F3DDD6", accent: "#D09A8F" },
  { name: "Xanh bơ", bg1: "#F3F6EF", bg2: "#DFE8D5", accent: "#93A786" },
  { name: "Tím lavender", bg1: "#F5F0FA", bg2: "#E5D9F2", accent: "#B9A3D0" },
  { name: "Be sữa", bg1: "#FBF6EC", bg2: "#EFE1CB", accent: "#CDB198" },
  { name: "Xanh mint", bg1: "#EEF7F6", bg2: "#D3EAE7", accent: "#8FBEC0" },
  { name: "Đào nhạt", bg1: "#FDF3EA", bg2: "#F7DFC9", accent: "#E0A87C" },
  { name: "Trắng kem", bg1: "#FCFAF5", bg2: "#F1EADB", accent: "#DCC6A4" },
  { name: "Xanh than", bg1: "#EFF1F4", bg2: "#D9DEE6", accent: "#8C99AD" },
];

interface CatalogCategory {
  slug: string;
  name: string;
  prefix: string;
  weight: number;
  sizes: string[];
  featured: boolean;
  desc: string;
  items: { name: string; price: number; variantCount?: number }[];
}

const CATALOG: CatalogCategory[] = [
  {
    slug: "but-gel", name: "Bút gel", prefix: "NEA-BG", weight: 30, sizes: ["0.5mm", "0.38mm", "0.7mm"], featured: true,
    desc: "Bút gel mực mượt, nét đều, màu pastel dịu mắt – phù hợp ghi chép hằng ngày và trang trí sổ tay.",
    items: [
      { name: "Bút gel nét mảnh NEA Pastel 0.5mm", price: 18000 },
      { name: "Bút gel ngòi kim Morning 0.38mm", price: 22000 },
      { name: "Bút gel bấm NEA Daily 0.5mm", price: 25000 },
      { name: "Bút gel mực nước Morandi", price: 28000 },
      { name: "Bút gel siêu mịn 0.4mm", price: 20000 },
      { name: "Bút gel thân kim loại Rose Gold", price: 38000 },
    ],
  },
  {
    slug: "but-highlight", name: "Bút highlight", prefix: "NEA-HL", weight: 25, sizes: ["Ngọn dẹt", "Ngọn tròn", "Mini"], featured: false,
    desc: "Bút highlight màu pastel trong trẻo, không lem, giúp ghi chú nổi bật mà vẫn nhẹ nhàng.",
    items: [
      { name: "Bút highlight pastel NEA", price: 16000 },
      { name: "Bút highlight 6 màu pastel", price: 26000 },
      { name: "Bút highlight trong suốt Vintage", price: 18000 },
      { name: "Bút highlight mini kèm bookmark", price: 15000 },
    ],
  },
  {
    slug: "but-calligraphy", name: "Bút calligraphy", prefix: "NEA-CL", weight: 35, sizes: ["Ngòi 2 đầu", "Brush", "Ngòi mềm"], featured: false,
    desc: "Bút calligraphy & brush pen cho những dòng chữ đẹp, trang trí tiêu đề và luyện chữ thư pháp.",
    items: [
      { name: "Bút calligraphy ngòi 2 đầu", price: 32000 },
      { name: "Bút lông mềm Brush Pen", price: 38000 },
      { name: "Bút thư pháp mực đen", price: 45000 },
    ],
  },
  {
    slug: "so-tay-a5", name: "Sổ tay A5", prefix: "NEA-A5", weight: 320, sizes: ["Kẻ ngang", "Chấm bi", "Ô vuông"], featured: true,
    desc: "Sổ tay A5 bìa cứng cáp, giấy 100gsm chống lem mực – người bạn đồng hành cho học tập và công việc.",
    items: [
      { name: "Sổ tay A5 bìa da PU Morandi", price: 89000, variantCount: 5 },
      { name: "Sổ tay A5 kẻ ngang 200 trang", price: 65000 },
      { name: "Sổ tay A5 chấm bi Dot Grid", price: 72000 },
      { name: "Sổ tay A5 bìa cứng lò xo", price: 78000 },
      { name: "Sổ tay A5 6 lỗ loose-leaf", price: 95000 },
      { name: "Sổ tay A5 bìa nỉ mềm mại", price: 82000 },
    ],
  },
  {
    slug: "so-tay-b5", name: "Sổ tay B5", prefix: "NEA-B5", weight: 420, sizes: ["Kẻ ngang", "Ô vuông", "Lò xo"], featured: false,
    desc: "Sổ tay B5 khổ lớn, nhiều trang cho việc học tập, vẽ sơ đồ tư duy và ghi chép chi tiết.",
    items: [
      { name: "Sổ tay B5 kẻ ngang 180 trang", price: 85000 },
      { name: "Sổ tay B5 ô vuông", price: 90000 },
      { name: "Sổ tay B5 lò xo 120 trang", price: 78000 },
      { name: "Sổ tay B5 bìa da PU cao cấp", price: 145000 },
    ],
  },
  {
    slug: "so-tay-mini-a7", name: "Sổ tay mini A7", prefix: "NEA-A7", weight: 90, sizes: ["Kẻ ngang", "Chấm bi"], featured: false,
    desc: "Sổ tay mini A7 nhỏ gọn bỏ túi, tiện ghi chú nhanh hằng ngày.",
    items: [
      { name: "Sổ tay mini A7 bìa nỉ", price: 22000 },
      { name: "Sổ tay mini A7 túi áo", price: 18000 },
      { name: "Sổ tay mini A7 combo 3 cuốn", price: 52000 },
    ],
  },
  {
    slug: "giay-ghi-chu", name: "Giấy ghi chú", prefix: "NEA-NT", weight: 120, sizes: ["4 khối", "Trong suốt", "Mini"], featured: true,
    desc: "Giấy ghi chú & sticky note màu pastel, bám tốt, xé sạch – cho bàn học gọn gàng và đáng yêu.",
    items: [
      { name: "Giấy ghi chú pastel 4 khối", price: 35000 },
      { name: "Sticky note trong suốt", price: 26000 },
      { name: "Giấy note động vật dễ thương", price: 30000 },
      { name: "Giấy ghi chú kẻ ô vuông", price: 22000 },
      { name: "Memo pad lâu đài pastel", price: 38000 },
    ],
  },
  {
    slug: "bookmark", name: "Bookmark", prefix: "NEA-BM", weight: 20, sizes: ["Kim loại", "Nhựa", "Giấy kraft"], featured: true,
    desc: "Bookmark đánh dấu trang sách xinh xắn, nhiều chất liệu, món quà nhỏ dễ thương cho người thích đọc sách.",
    items: [
      { name: "Bookmark kim loại mạ vàng", price: 28000 },
      { name: "Bookmark nhựa trong suốt pastel", price: 12000 },
      { name: "Set bookmark giấy kraft 10 cái", price: 25000 },
    ],
  },
  {
    slug: "hop-but", name: "Hộp bút", prefix: "NEA-PC", weight: 150, sizes: ["Canvas", "PU", "Nhựa"], featured: true,
    desc: "Hộp bút & túi bút đựng vừa đủ bút, thước, gọt – bền đẹp theo phong cách tối giản.",
    items: [
      { name: "Hộp bút vải canvas Morandi", price: 55000 },
      { name: "Hộp bút nhựa trong suốt", price: 38000 },
      { name: "Hộp bút 2 ngăn da PU", price: 82000 },
      { name: "Hộp bút kéo khóa chống sốc", price: 68000 },
    ],
  },
  {
    slug: "tui-dung-tai-lieu", name: "Túi đựng tài liệu", prefix: "NEA-FL", weight: 180, sizes: ["A4 nút bấm", "A4 khóa kéo", "12 ngăn"], featured: false,
    desc: "Túi đựng tài liệu, file hồ sơ giúp sắp xếp giấy tờ, bài kiểm tra gọn gàng.",
    items: [
      { name: "Túi đựng tài liệu A4 nút bấm", price: 32000 },
      { name: "Túi đựng tài liệu A4 khóa kéo", price: 45000 },
      { name: "File đựng hồ sơ 12 ngăn", price: 52000 },
    ],
  },
  {
    slug: "phu-kien-hoc-tap", name: "Phụ kiện học tập", prefix: "NEA-AC", weight: 100, sizes: ["Pastel", "Morandi"], featured: false,
    desc: "Thước, gọt bút chì, washi tape, kẹp giấy... những phụ kiện nhỏ hoàn thiện góc học tập.",
    items: [
      { name: "Bộ thước kẻ pastel 4 món", price: 25000 },
      { name: "Gọt bút chì kèm tẩy", price: 15000 },
      { name: "Băng dính washi 10 cuộn", price: 42000 },
      { name: "Kẹp bướm pastel hộp 20 cái", price: 28000 },
      { name: "Bộ kẹp giấy & đinh ghim Morandi", price: 32000 },
    ],
  },
  {
    slug: "combo-van-phong-pham", name: "Combo văn phòng phẩm", prefix: "NEA-CB", weight: 600, sizes: ["Cơ bản", "Đầy đủ", "Quà tặng"], featured: true,
    desc: "Combo văn phòng phẩm được NEA tuyển chọn – tiết kiệm hơn khi mua lẻ, sẵn sàng làm quà tặng.",
    items: [
      { name: "Combo học sinh cấp 3", price: 129000 },
      { name: "Combo góc học tập pastel", price: 199000 },
      { name: "Combo dân văn phòng", price: 249000 },
      { name: "Combo quà tặng NEA xinh xắn", price: 289000 },
    ],
  },
];

/* ─────────────────────────── Seed chính ─────────────────────────── */

async function seedRolesAndUsers() {
  console.log("→ Đồng bộ roles & permissions...");
  for (const roleName of Object.keys(ROLE_PERMISSIONS) as RoleName[]) {
    await prisma.role.upsert({
      where: { name: roleName },
      create: { name: roleName, label: ROLE_LABELS[roleName], description: ROLE_LABELS[roleName] },
      update: { label: ROLE_LABELS[roleName] },
    });
  }
  for (const p of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      create: { code: p.code, description: p.description },
      update: { description: p.description },
    });
  }
  const perms = await prisma.permission.findMany();
  const permByCode = new Map(perms.map((p) => [p.code, p.id]));
  const roles = await prisma.role.findMany();

  for (const role of roles) {
    const codes = ROLE_PERMISSIONS[role.name as RoleName] ?? [];
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (codes.length > 0) {
      await prisma.rolePermission.createMany({
        data: codes.map((c) => ({ roleId: role.id, permissionId: permByCode.get(c)! })).filter((x) => x.permissionId),
        skipDuplicates: true,
      });
    }
  }

  const roleId = (name: RoleName) => roles.find((r) => r.name === name)!.id;

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@nea.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "NeaAdmin@2026";

  const users: { email: string; password: string; role: RoleName; name: string }[] = [
    { email: adminEmail, password: adminPassword, role: "SUPER_ADMIN", name: "Quản trị viên NEA" },
    { email: "sales@nea.local", password: "NeaSales@2026", role: "SALES_STAFF", name: "Nhân viên bán hàng" },
    { email: "warehouse@nea.local", password: "NeaKho@2026", role: "WAREHOUSE_STAFF", name: "Nhân viên kho" },
    { email: "orders@nea.local", password: "NeaDon@2026", role: "ORDER_STAFF", name: "Nhân viên xử lý đơn" },
    { email: "khachhang@nea.local", password: "NeaKhach@2026", role: "CUSTOMER", name: "Khách hàng mẫu" },
  ];

  let adminId = "";
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 12);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      create: { name: u.name, email: u.email, passwordHash, roleId: roleId(u.role), isActive: true },
      update: { roleId: roleId(u.role), name: u.name, isActive: true },
    });
    if (u.role === "SUPER_ADMIN") adminId = user.id;
    if (u.role === "CUSTOMER") {
      const existingCustomer = await prisma.customer.findUnique({ where: { userId: user.id } });
      if (!existingCustomer) {
        await prisma.customer.create({
          data: { userId: user.id, name: u.name, phone: "0900000001", email: u.email, isSample: true },
        });
      }
      // Tạo sẵn 1 đơn mẫu gắn tài khoản khách hàng nếu chưa có
      const hasOrder = await prisma.order.findFirst({ where: { userId: user.id } });
      if (!hasOrder) {
        // sẽ tạo sau khi có sản phẩm
      }
    }
  }

  console.log(`  ✓ Tài khoản: ${adminEmail} (SUPER_ADMIN) + 3 nhân viên + 1 khách hàng mẫu`);
  return { adminId, customerUserId: (await prisma.user.findUnique({ where: { email: "khachhang@nea.local" } }))!.id };
}

async function seedSettings(featuredCategorySlugs: string[], featuredProductSlugs: string[]) {
  console.log("→ Ghi cài đặt mặc định (cửa hàng, ngân hàng, vận chuyển, thanh toán)...");
  const testMode = process.env.PAYMENT_TEST_MODE === "true";
  await setSetting(
    "store",
    {
      ...DEFAULT_STORE,
      featuredCategorySlugs,
      featuredProductSlugs,
    },
    "appearance"
  );
  await setSetting("bank", DEFAULT_BANK, "payment");
  await setSetting("shipping", DEFAULT_SHIPPING, "shipping");
  await setSetting(
    "payment",
    {
      ...DEFAULT_PAYMENT,
      payosEnabled: testMode,
      testModeNotice: testMode
        ? "payOS đang ở chế độ thử nghiệm (chưa cấu hình API key). Giao dịch mô phỏng không tính vào doanh thu thật."
        : "",
    },
    "payment"
  );
  await setSetting("general", DEFAULT_GENERAL, "system");
}

async function seedCatalog(adminId: string) {
  console.log("→ Tạo danh mục, thương hiệu và 50 sản phẩm mẫu (ảnh placeholder sinh bằng Sharp)...");

  // Thương hiệu
  const brandDefs = [
    { name: "NEA Studio", slug: "nea-studio" },
    { name: "Pastel Lab", slug: "pastel-lab" },
    { name: "Morandi Home", slug: "morandi-home" },
    { name: "Daily Note", slug: "daily-note" },
  ];
  const brands = [];
  for (const b of brandDefs) {
    brands.push(await prisma.brand.upsert({ where: { slug: b.slug }, create: b, update: { name: b.name, isActive: true } }));
  }

  // Danh mục
  const categoryBySlug = new Map<string, { id: string; slug: string; name: string }>();
  for (let i = 0; i < CATALOG.length; i++) {
    const c = CATALOG[i];
    const category = await prisma.category.upsert({
      where: { slug: c.slug },
      create: {
        name: c.name,
        slug: c.slug,
        description: c.desc,
        sortOrder: i + 1,
        isFeatured: c.featured,
        isActive: true,
        seoTitle: `${c.name} – NEA Stationery`,
        seoDescription: `${c.desc} Mua online tại NEA Stationery, giao hàng toàn quốc.`,
      },
      update: { name: c.name, description: c.desc, sortOrder: i + 1, isFeatured: c.featured, isActive: true },
    });
    categoryBySlug.set(c.slug, { id: category.id, slug: category.slug, name: category.name });
  }

  // Sản phẩm
  let globalIdx = 0;
  const created: { id: string; slug: string; name: string; price: number; variants: { id: string; name: string }[] }[] = [];

  for (const c of CATALOG) {
    const category = categoryBySlug.get(c.slug)!;
    for (let itemIdx = 0; itemIdx < c.items.length; itemIdx++) {
      const item = c.items[itemIdx];
      const idx = globalIdx++;
      const slug = slugify(item.name);
      const sku = `${c.prefix}-${String(itemIdx + 1).padStart(2, "0")}`;
      const variantCount = item.variantCount ?? 2 + (idx % 3 === 0 ? 1 : 0);
      const hasSale = idx % 4 === 1;
      const salePrice = hasSale ? Math.max(1000, Math.round((item.price * 0.85) / 1000) * 1000) : null;
      const theme = PALETTE[idx % PALETTE.length];
      const brand = brands[idx % brands.length];

      const variants = [];
      for (let vi = 0; vi < variantCount; vi++) {
        const color = PALETTE[(idx + vi) % PALETTE.length];
        const size = c.sizes[vi % c.sizes.length];
        const vPrice = Math.round((item.price + vi * 2000) / 1000) * 1000;
        const vSale = hasSale ? Math.max(1000, Math.round((vPrice * 0.85) / 1000) * 1000) : null;
        variants.push({
          sku: `${sku}${String.fromCharCode(65 + vi)}`,
          name: `${color.name} / ${size}`,
          color: color.name,
          size,
          pattern: "",
          price: vPrice,
          originalPrice: hasSale ? vPrice : null,
          salePrice: vSale,
          image: "",
          stock: idx < 3 ? 1 + (vi % 2) : 8 + ((idx * 7 + vi * 5) % 40),
          isActive: true,
          sortOrder: vi,
        });
      }

      const product = await createProduct(
        {
          name: item.name,
          slug,
          sku,
          categoryId: category.id,
          brandId: brand.id,
          shortDescription: `${item.name} – ${c.name.toLowerCase()} tối giản, chất lượng tốt, phong cách Hàn Quốc.`,
          description:
            `<h2>Đặc điểm nổi bật</h2><p>${item.name} thuộc nhóm <strong>${c.name.toLowerCase()}</strong> của NEA Stationery – thiết kế tối giản, tông màu pastel Morandi dịu nhẹ, phù hợp học sinh, sinh viên và dân văn phòng.</p>` +
            `<h2>Thông tin sản phẩm</h2><ul><li>Danh mục: ${c.name}</li><li>Thương hiệu: ${brand.name}</li><li>Khối lượng: ${c.weight}g</li><li>Bảo hành đổi trả 7 ngày nếu lỗi sản phẩm</li></ul>` +
            `<h2>Gợi ý sử dụng</h2><p>Kết hợp cùng các sản phẩm khác trong bộ sưu tập NEA để góc học tập thêm xinh xắn. Mua nhiều được giảm giá tự động theo số lượng.</p>`,
          price: item.price,
          originalPrice: hasSale ? item.price : null,
          salePrice,
          costPrice: Math.round((item.price * 0.55) / 1000) * 1000,
          status: "ACTIVE",
          isFeatured: idx % 9 === 0,
          weightGram: c.weight,
          lengthCm: 18,
          widthCm: 12,
          heightCm: 3,
          seoTitle: `${item.name} – Giá chỉ ${item.price.toLocaleString("vi-VN")}₫`,
          seoDescription: `${item.name} chính hãng tại NEA Stationery. ${c.desc}`,
          tags: [c.name.toLowerCase(), "văn phòng phẩm", "stationery", colorTag(c.slug)],
          publishedAt: null,
          variants,
          images: [],
          videos: [],
          relatedIds: [],
        },
        adminId
      );

      // Ảnh placeholder: 1 ảnh chính + 1 ảnh cho mỗi biến thể (tối đa 5 biến thể)
      const primaryPng = await makeSquarePng({ title: item.name, subtitle: `${c.name} · NEA Stationery`, bg1: theme.bg1, bg2: theme.bg2, accent: theme.accent });
      const primary = await processAndSaveImage(primaryPng, { prefix: "products", maxBytesMb: 2 });
      await prisma.productImage.create({
        data: {
          productId: product.id,
          url: primary.url,
          thumbUrl: primary.thumbUrl,
          smUrl: primary.smUrl,
          mdUrl: primary.mdUrl,
          lgUrl: primary.lgUrl,
          alt: item.name,
          width: primary.width,
          height: primary.height,
          sizeBytes: primary.sizeBytes,
          lqip: primary.lqip,
          sortOrder: 0,
          isPrimary: true,
          isSample: true,
        },
      });

      const productVariants = await prisma.productVariant.findMany({
        where: { productId: product.id },
        orderBy: { sortOrder: "asc" },
      });

      for (let vi = 0; vi < productVariants.length && vi < 5; vi++) {
        const v = productVariants[vi];
        const vColor = PALETTE[(idx + vi) % PALETTE.length];
        const vPng = await makeSquarePng({ title: v.name, subtitle: `${item.name}`, bg1: vColor.bg1, bg2: vColor.bg2, accent: vColor.accent });
        const vImg = await processAndSaveImage(vPng, { prefix: "products", maxBytesMb: 2 });
        await prisma.productImage.create({
          data: {
            productId: product.id,
            variantId: v.id,
            url: vImg.url,
            thumbUrl: vImg.thumbUrl,
            smUrl: vImg.smUrl,
            mdUrl: vImg.mdUrl,
            lgUrl: vImg.lgUrl,
            alt: `${item.name} – ${v.name}`,
            width: vImg.width,
            height: vImg.height,
            sizeBytes: vImg.sizeBytes,
            lqip: vImg.lqip,
            sortOrder: vi + 1,
            isPrimary: false,
            isSample: true,
          },
        });
        await prisma.productVariant.update({ where: { id: v.id }, data: { image: vImg.mdUrl, isSample: true } });
      }

      // Video giới thiệu MP4 nhỏ (test FFmpeg + poster) cho một số sản phẩm
      if (idx % 12 === 0) {
        try {
          const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "nea-seed-video-"));
          const outPath = path.join(tmpDir, "demo.mp4");
          const colorHex = theme.accent.replace("#", "0x");
          await execFileAsync("ffmpeg", [
            "-y", "-f", "lavfi", "-i", `color=c=${colorHex}:s=640x360:d=2`,
            "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-movflags", "+faststart", outPath,
          ], { timeout: 30_000 });
          const mp4 = await fs.readFile(outPath);
          await fs.rm(tmpDir, { recursive: true, force: true });
          const video = await processAndSaveVideo(mp4, { prefix: "videos", maxBytesMb: 30 });
          await prisma.productVideo.create({
            data: {
              productId: product.id,
              url: video.url,
              thumbnailUrl: video.thumbnailUrl,
              title: `Video giới thiệu ${item.name}`,
              sortOrder: 0,
              sizeBytes: video.sizeBytes,
              isSample: true,
            },
          });
        } catch (err) {
          console.warn(`  ! Bỏ qua video cho ${item.name}: ${(err as Error).message}`);
        }
      }

      // Doanh số mẫu ban đầu để trang “Bán chạy” có dữ liệu
      await prisma.product.update({
        where: { id: product.id },
        data: { isSample: true, soldCount: (idx * 13 + 7) % 60 },
      });

      created.push({
        id: product.id,
        slug: product.slug,
        name: product.name,
        price: item.price,
        variants: productVariants.map((v) => ({ id: v.id, name: v.name })),
      });

      if ((idx + 1) % 10 === 0) console.log(`  … đã tạo ${idx + 1}/50 sản phẩm`);
    }
  }

  // Sản phẩm liên quan: gán 4 sản phẩm lân cận cho mỗi sản phẩm
  for (let i = 0; i < created.length; i++) {
    const related = [1, 2, 3, 4].map((d) => created[(i + d) % created.length]).filter((p) => p.id !== created[i].id);
    await prisma.relatedProduct.createMany({
      data: related.map((r) => ({ productId: created[i].id, relatedId: r.id })),
      skipDuplicates: true,
    });
  }

  return created;
}

function colorTag(slug: string): string {
  const map: Record<string, string> = {
    "but-gel": "pastel", "but-highlight": "pastel", "but-calligraphy": "calligraphy", "so-tay-a5": "sổ tay",
    "so-tay-b5": "sổ tay", "so-tay-mini-a7": "sổ tay mini", "giay-ghi-chu": "sticky note", bookmark: "đánh dấu sách",
    "hop-but": "hộp bút", "tui-dung-tai-lieu": "file tài liệu", "phu-kien-hoc-tap": "washi", "combo-van-phong-pham": "combo",
  };
  return map[slug] ?? "stationery";
}

async function seedBanners() {
  console.log("→ Tạo banner trang chủ (ảnh sinh cục bộ)...");
  const defs = [
    {
      title: "Bộ sưu tập Pastel 2026",
      subtitle: "Bút gel, sổ tay, sticky note tông màu dịu nhẹ – tối giản Hàn Quốc",
      linkUrl: "/san-pham",
      bg1: "#FBF1EE", bg2: "#F3DDD6", accent: "#D09A8F",
    },
    {
      title: "Mùa tựu trường – Combo tiết kiệm",
      subtitle: "Combo học sinh, sinh viên từ 129.000₫ – giảm thêm khi mua nhiều",
      linkUrl: "/danh-muc/combo-van-phong-pham",
      bg1: "#EEF7F6", bg2: "#D3EAE7", accent: "#8FBEC0",
    },
    {
      title: "Sổ tay & Planner xinh xắn",
      subtitle: "Sổ tay A5, B5, mini A7 cho góc học tập tối giản",
      linkUrl: "/danh-muc/so-tay-a5",
      bg1: "#FBF6EC", bg2: "#EFE1CB", accent: "#CDB198",
    },
  ];

  for (let i = 0; i < defs.length; i++) {
    const d = defs[i];
    const png = await makeSquarePng({ title: d.title, subtitle: d.subtitle, bg1: d.bg1, bg2: d.bg2, accent: d.accent, width: 1600, height: 760 });
    const img = await processAndSaveImage(png, { prefix: "banners", maxBytesMb: 2 });
    await prisma.banner.create({
      data: {
        title: d.title,
        subtitle: d.subtitle,
        imageUrl: img.lgUrl || img.url,
        linkUrl: d.linkUrl,
        position: "HOME_HERO",
        sortOrder: i,
        isActive: true,
        isSample: true,
      },
    });
  }
}

async function seedPromotions(created: { id: string; slug: string; name: string; price: number }[]) {
  console.log("→ Tạo mã giảm giá, khuyến mãi & tier mua nhiều giảm giá...");

  // Tiers: mua nhiều giảm giá
  await prisma.promotionTier.createMany({
    data: [
      { name: "Mua 2–3 món giảm 3%", minQty: 2, maxQty: 3, discountPercent: 3, isActive: true, isSample: true, sortOrder: 1 },
      { name: "Mua 4–9 món giảm 5%", minQty: 4, maxQty: 9, discountPercent: 5, isActive: true, isSample: true, sortOrder: 2 },
      { name: "Mua từ 10 món giảm 10%", minQty: 10, maxQty: null, discountPercent: 10, isActive: true, isSample: true, sortOrder: 3 },
    ],
  });

  const category = async (slug: string) => (await prisma.category.findUnique({ where: { slug } }))!.id;
  const cats = { soTay: await category("so-tay-a5"), combo: await category("combo-van-phong-pham") };

  // Coupons
  await prisma.coupon.createMany({
    data: [
      {
        code: "NEA10", name: "Giảm 10% cho đơn từ 150.000₫", description: "Ưu đãi thành viên – giảm tối đa 30.000₫",
        type: "PERCENT", value: 10, minOrderValue: 150000, maxDiscount: 30000, usageLimit: 200, perCustomerLimit: 2, isActive: true, isSample: true,
      },
      {
        code: "GIAM20K", name: "Giảm ngay 20.000₫", description: "Áp dụng cho đơn từ 99.000₫",
        type: "FIXED", value: 20000, minOrderValue: 99000, usageLimit: 100, isActive: true, isSample: true,
      },
      {
        code: "FREESHIP", name: "Miễn phí vận chuyển", description: "Miễn phí vận chuyển cho đơn từ 100.000₫",
        type: "FREE_SHIPPING", value: 0, minOrderValue: 100000, usageLimit: 150, isActive: true, isSample: true,
      },
    ],
  });
  await prisma.coupon.create({
    data: {
      code: "SOTAY15", name: "Sổ tay giảm 15%", description: "Áp dụng cho danh mục Sổ tay A5, đơn từ 120.000₫",
      type: "PERCENT", value: 15, minOrderValue: 120000, maxDiscount: 50000, usageLimit: 50, appliesTo: "CATEGORIES", isActive: true, isSample: true,
      categories: { create: [{ categoryId: cats.soTay }] },
    },
  });
  await prisma.coupon.create({
    data: {
      code: "COMBO50", name: "Combo giảm 50.000₫", description: "Áp dụng cho danh mục Combo văn phòng phẩm, đơn từ 400.000₫",
      type: "FIXED", value: 50000, minOrderValue: 400000, usageLimit: 30, appliesTo: "CATEGORIES", isActive: true, isSample: true,
      categories: { create: [{ categoryId: cats.combo }] },
    },
  });

  // Promotions (chương trình / bộ sưu tập)
  const pastelProducts = created.slice(0, 8).map((p) => p.id);
  const combos = created.filter((p) => p.slug.startsWith("combo-"));
  const bookmark = created.find((p) => p.slug.startsWith("bookmark-"))!;

  await prisma.promotion.create({
    data: {
      name: "Bộ sưu tập Pastel 2026", slug: "bo-suu-tap-pastel-2026", type: "PRODUCT",
      description: "Những món đồ tông pastel được yêu thích nhất – giảm đến 10% khi mua trong bộ sưu tập.",
      discountPercent: 10, isActive: true, isFeatured: true, isSample: true,
      products: { create: pastelProducts.map((productId) => ({ productId })) },
    },
  });
  await prisma.promotion.create({
    data: {
      name: "Combo mùa tựu trường", slug: "combo-mua-tuu-truong", type: "COMBO",
      description: "Chọn từ 3 sản phẩm combo để nhận ưu đãi thêm 15.000₫ – sẵn sàng cho năm học mới.",
      discountAmount: 15000, minQuantity: 3, isActive: true, isFeatured: true, isSample: true,
      products: { create: combos.map((c) => ({ productId: c.id })) },
    },
  });
  await prisma.promotion.create({
    data: {
      name: "Mua nhiều tiết kiệm hơn", slug: "mua-nhieu-tiet-kiem-hon", type: "BULK",
      description: "Mua càng nhiều giảm càng sâu: 2–3 món giảm 3%, 4–9 món giảm 5%, từ 10 món giảm 10%.",
      discountPercent: 10, minQuantity: 2, isActive: true, isFeatured: false, isSample: true,
      tiers: {
        create: [
          { name: "Mua 2–3 món", minQty: 2, maxQty: 3, discountPercent: 3, sortOrder: 1 },
          { name: "Mua 4–9 món", minQty: 4, maxQty: 9, discountPercent: 5, sortOrder: 2 },
          { name: "Mua từ 10 món", minQty: 10, maxQty: null, discountPercent: 10, sortOrder: 3 },
        ],
      },
    },
  });
  await prisma.promotion.create({
    data: {
      name: "Quà xinh cho đơn từ 500.000₫", slug: "qua-xinh-don-500k", type: "GIFT",
      description: "Đơn hàng từ 500.000₫ được tặng kèm 1 bookmark xinh xắn (số lượng quà có hạn).",
      minOrderValue: 500000, isActive: true, isFeatured: false, isSample: true,
      giftProductId: bookmark.id,
    },
  });
  await prisma.promotion.create({
    data: {
      name: "Ưu đãi sổ tay – Planner", slug: "uu-dai-so-tay-planner", type: "CATEGORY",
      description: "Giảm 15% cho các mẫu sổ tay A5 được yêu thích trong tháng này.",
      discountPercent: 15, isActive: true, isFeatured: false, isSample: true,
      categories: { create: [{ categoryId: cats.soTay }] },
    },
  });
}

async function seedReviews(created: { id: string; slug: string; name: string }[]) {
  console.log("→ Tạo đánh giá mẫu...");
  const names = ["Minh Anh", "Thu Hà", "Gia Bảo", "Ngọc Nhi", "Quốc Huy", "Khánh Linh", "Hải Yến", "Minh Quân", "Phương Thảo", "Đức Anh"];
  const contents = [
    "Sản phẩm xinh hơn hình, màu pastel rất dịu. Đóng gói cẩn thận, giao nhanh.",
    "Chất lượng tốt so với giá tiền, mình sẽ mua thêm để tặng bạn.",
    "Dùng ghi chú rất mượt, giấy dày không lem mực. Rất đáng mua!",
    "Màu y như hình, shop tư vấn nhiệt tình. 5 sao cho NEA.",
    "Hàng chính hãng, đóng gói kỹ có kèm thiệp cảm ơn dễ thương.",
    "Mua combo tiết kiệm hơn hẳn, sẽ ủng hộ shop dài dài.",
  ];

  const touched = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const p = created[(i * 5 + 2) % created.length];
    await prisma.review.create({
      data: {
        productId: p.id,
        customerName: names[i % names.length],
        rating: i % 6 === 0 ? 4 : 5,
        content: contents[i % contents.length],
        status: i % 6 === 5 ? "PENDING" : "APPROVED",
        isSample: true,
      },
    });
    touched.add(p.id);
  }

  for (const productId of touched) {
    const agg = await prisma.review.aggregate({
      where: { productId, status: "APPROVED" },
      _avg: { rating: true },
      _count: { id: true },
    });
    await prisma.product.update({
      where: { id: productId },
      data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count.id },
    });
  }
}

async function seedOrders(
  created: { id: string; slug: string; name: string; price: number }[],
  adminId: string,
  customerUserId: string
) {
  console.log("→ Tạo đơn hàng mẫu (COD, chuyển khoản, đã hủy, đang giao...) qua đúng nghiệp vụ...");
  const variantOf = async (slug: string, variantIdx = 0) => {
    const p = await prisma.product.findUnique({ where: { slug }, include: { variants: { orderBy: { sortOrder: "asc" } } } });
    if (!p) throw new Error(`Không tìm thấy sản phẩm ${slug}`);
    return p.variants[Math.min(variantIdx, p.variants.length - 1)];
  };
  const itemsFor = async (defs: [string, number, number?][]) => {
    const items: { variantId: string; quantity: number }[] = [];
    for (const [slug, qty, vi] of defs) {
      const v = await variantOf(slug, vi ?? 0);
      items.push({ variantId: v.id, quantity: qty });
    }
    return items;
  };

  async function place(cfg: {
    name: string;
    phone: string;
    province: string;
    district: string;
    ward: string;
    address: string;
    method: "COD" | "BANK_TRANSFER";
    items: [string, number, number?][];
    coupon?: string;
    note?: string;
    userId?: string | null;
  }) {
    const res = await createOrder(
      {
        items: await itemsFor(cfg.items),
        couponCode: cfg.coupon ?? null,
        shippingName: cfg.name,
        shippingPhone: cfg.phone,
        shippingEmail: "sample@nea.local",
        shippingProvince: cfg.province,
        shippingProvinceCode: null,
        shippingDistrict: cfg.district,
        shippingWard: cfg.ward,
        shippingAddress: cfg.address,
        note: cfg.note ?? null,
        paymentMethod: cfg.method,
      },
      cfg.userId ?? null
    );
    await prisma.order.update({ where: { id: res.order.id }, data: { isSample: true } });
    return res.order;
  }

  async function backdate(orderId: string, daysAgo: number) {
    const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    await prisma.order.update({
      where: { id: orderId },
      data: {
        createdAt: d,
        confirmedAt: order?.confirmedAt ? d : order?.confirmedAt,
        paidAt: order?.paidAt ? d : order?.paidAt,
        completedAt: order?.completedAt ? d : order?.completedAt,
      },
    });
    await prisma.payment.updateMany({ where: { orderId }, data: { createdAt: d } });
    await prisma.orderStatusHistory.updateMany({ where: { orderId }, data: { createdAt: d } });
  }

  // 1. COD – giao & hoàn thành (9 ngày trước)
  const o1 = await place({
    name: "Trần Minh Anh", phone: "0901111222", province: "TP. Hồ Chí Minh", district: "Quận 1", ward: "Phường Bến Nghé",
    address: "123 Lê Lợi, Tòa nhà NEA", method: "COD",
    items: [["but-gel-net-manh-nea-pastel-0-5mm", 2], ["so-tay-a5-ke-ngang-200-trang", 1], ["giay-ghi-chu-pastel-4-khoi", 1]],
    note: "Giao giờ hành chính, gọi trước khi giao.",
  });
  await updateOrderStatus(o1.id, "CONFIRMED", { actorId: adminId });
  await updateOrderStatus(o1.id, "PACKING", { actorId: adminId });
  await updateOrderStatus(o1.id, "SHIPPING", { actorId: adminId, trackingCode: "GHN261200001", shippingProvider: "GHN" });
  await updateOrderStatus(o1.id, "DELIVERED", { actorId: adminId });
  await updateOrderStatus(o1.id, "COMPLETED", { actorId: adminId });
  await backdate(o1.id, 9);

  // 2. COD – đã giao, có mã NEA10 + giảm mua nhiều (4 ngày trước)
  const o2 = await place({
    name: "Lê Thu Hà", phone: "0902222333", province: "Hà Nội", district: "Quận Cầu Giấy", ward: "Phường Dịch Vọng",
    address: "45 Trần Thái Tông", method: "COD", coupon: "NEA10",
    items: [["hop-but-vai-canvas-morandi", 1], ["bookmark-kim-loai-ma-vang", 2], ["but-highlight-pastel-nea", 3]],
  });
  await updateOrderStatus(o2.id, "CONFIRMED", { actorId: adminId });
  await updateOrderStatus(o2.id, "PACKING", { actorId: adminId });
  await updateOrderStatus(o2.id, "SHIPPING", { actorId: adminId, trackingCode: "GHTK261200002", shippingProvider: "GHTK" });
  await updateOrderStatus(o2.id, "DELIVERED", { actorId: adminId });
  await backdate(o2.id, 4);

  // 3. Chuyển khoản – admin xác nhận, đang đóng gói (6 ngày trước)
  const o3 = await place({
    name: "Phạm Gia Bảo", phone: "0903333444", province: "Đà Nẵng", district: "Quận Hải Châu", ward: "Phường Thạch Thang",
    address: "78 Bạch Đằng", method: "BANK_TRANSFER",
    items: [["so-tay-b5-o-vuong", 1], ["but-gel-bam-nea-daily-0-5mm", 2]],
  });
  await confirmPayment(o3.id, { actorId: adminId, note: "Đã đối chiếu chuyển khoản VietQR" });
  await updateOrderStatus(o3.id, "CONFIRMED", { actorId: adminId });
  await updateOrderStatus(o3.id, "PACKING", { actorId: adminId });
  await backdate(o3.id, 6);

  // 4. COD – chờ xác nhận (hôm nay)
  const o4 = await place({
    name: "Võ Ngọc Nhi", phone: "0904444555", province: "Cần Thơ", district: "Quận Ninh Kiều", ward: "Phường An Hòa",
    address: "12 Nguyễn Văn Cừ", method: "COD",
    items: [["combo-hoc-sinh-cap-3", 1]],
  });
  void o4;

  // 5. Chuyển khoản – chờ thanh toán (hôm nay)
  await place({
    name: "Đặng Quốc Huy", phone: "0905555666", province: "TP. Hồ Chí Minh", district: "Quận 7", ward: "Phường Tân Phong",
    address: "88 Nguyễn Thị Thập", method: "BANK_TRANSFER", coupon: "FREESHIP",
    items: [["tui-dung-tai-lieu-a4-khoa-keo", 2], ["file-dung-ho-so-12-ngan", 1]],
  });

  // 6. COD – khách hủy (hôm nay)
  const o6 = await place({
    name: "Bùi Khánh Linh", phone: "0906666777", province: "Hải Phòng", district: "Quận Ngô Quyền", ward: "Phường Lạch Tray",
    address: "23 Lạch Tray", method: "COD",
    items: [["so-tay-mini-a7-bia-ni", 2], ["giay-note-dong-vat-de-thuong", 1]],
  });
  await cancelOrder(o6.id, { reason: "Khách đổi ý không mua nữa", actorId: adminId });

  // 7. COD – giao & hoàn thành, có GIAM20K (14 ngày trước)
  const o7 = await place({
    name: "Nguyễn Hải Yến", phone: "0907777888", province: "Huế", district: "Quận Thuận Hóa", ward: "Phường Vĩnh Ninh",
    address: "5 Hùng Vương", method: "COD", coupon: "GIAM20K",
    items: [["combo-qua-tang-nea-xinh-xan", 1], ["bookmark-nhua-trong-suot-pastel", 1], ["but-calligraphy-ngoi-2-dau", 1]],
  });
  await updateOrderStatus(o7.id, "CONFIRMED", { actorId: adminId });
  await updateOrderStatus(o7.id, "PACKING", { actorId: adminId });
  await updateOrderStatus(o7.id, "SHIPPING", { actorId: adminId, trackingCode: "VTP261200003", shippingProvider: "Viettel Post" });
  await updateOrderStatus(o7.id, "DELIVERED", { actorId: adminId });
  await updateOrderStatus(o7.id, "COMPLETED", { actorId: adminId });
  await backdate(o7.id, 14);

  // 8. Chuyển khoản – khách đăng nhập (khachhang@nea.local), đã xác nhận (2 ngày trước)
  const o8 = await place({
    name: "Khách hàng mẫu", phone: "0900000001", province: "TP. Hồ Chí Minh", district: "Quận 3", ward: "Phường Võ Thị Sáu",
    address: "99 Điện Biên Phủ", method: "BANK_TRANSFER", coupon: "GIAM20K",
    items: [["but-gel-muc-nuoc-morandi", 3], ["bang-dinh-washi-10-cuon", 1]],
    userId: customerUserId,
  });
  await confirmPayment(o8.id, { actorId: adminId, note: "Đã đối chiếu chuyển khoản" });
  await updateOrderStatus(o8.id, "CONFIRMED", { actorId: adminId });
  await backdate(o8.id, 2);

  // Đánh dấu khách hàng mẫu
  await prisma.customer.updateMany({
    where: { phone: { in: ["0901111222", "0902222333", "0903333444", "0904444555", "0905555666", "0906666777", "0907777888", "0908888999", "0900000001"] } },
    data: { isSample: true },
  });

  console.log(`  ✓ Đã tạo 8 đơn hàng mẫu (7 đơn hợp lệ + 1 đơn hủy), doanh thu trải đều các ngày gần đây`);
  void created;
}

async function main() {
  console.log("════════ SEED NEA STATIONERY ════════");
  const { adminId, customerUserId } = await seedRolesAndUsers();

  const existingSampleProducts = await prisma.product.count({ where: { isSample: true } });
  if (existingSampleProducts > 0) {
    console.log(`→ Đã có ${existingSampleProducts} sản phẩm mẫu trong DB – bỏ qua tạo catalog/đơn hàng mẫu.`);
    console.log("  (Muốn seed lại từ đầu: npm run db:clear-sample rồi npm run db:seed, hoặc npm run db:reset)");
    const storeSetting = await prisma.setting.findUnique({ where: { key: "store" } });
    if (!storeSetting) await seedSettings([], []);
    console.log("════════ HOÀN TẤT (đồng bộ tài khoản & kiểm tra cài đặt) ════════");
    printCredentials();
    return;
  }

  const created = await seedCatalog(adminId);
  const featuredCategorySlugs = CATALOG.filter((c) => c.featured).map((c) => c.slug);
  const featuredProductSlugs = created.slice(0, 8).map((p) => p.slug);
  await seedSettings(featuredCategorySlugs, featuredProductSlugs);
  await seedBanners();
  await seedPromotions(created);
  await seedReviews(created);
  await seedOrders(created, adminId, customerUserId);

  const [productCount, variantCount, imageCount, videoCount, orderCount] = await Promise.all([
    prisma.product.count({ where: { isSample: true } }),
    prisma.productVariant.count({ where: { isSample: true } }),
    prisma.productImage.count({ where: { isSample: true } }),
    prisma.productVideo.count({ where: { isSample: true } }),
    prisma.order.count({ where: { isSample: true } }),
  ]);

  console.log("════════ HOÀN TẤT SEED ════════");
  console.log(`  Sản phẩm mẫu: ${productCount} · Biến thể: ${variantCount} · Ảnh: ${imageCount} · Video: ${videoCount} · Đơn mẫu: ${orderCount}`);
  printCredentials();
}

function printCredentials() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@nea.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "NeaAdmin@2026";
  console.log("\n  TÀI KHOẢN MẪU (chỉ dùng cho môi trường phát triển – hãy đổi mật khẩu/khóa trước khi lên production):");
  console.log(`  • SUPER_ADMIN : ${adminEmail} / ${adminPassword}`);
  console.log("  • SALES_STAFF : sales@nea.local / NeaSales@2026");
  console.log("  • WAREHOUSE   : warehouse@nea.local / NeaKho@2026");
  console.log("  • ORDER_STAFF : orders@nea.local / NeaDon@2026");
  console.log("  • CUSTOMER    : khachhang@nea.local / NeaKhach@2026");
  console.log("  Mã giảm giá mẫu: NEA10, GIAM20K, FREESHIP, SOTAY15, COMBO50\n");
}

main()
  .catch((err) => {
    console.error("SEED LỖI:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

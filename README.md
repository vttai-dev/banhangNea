# NEA Stationery – Website thương mại điện tử văn phòng phẩm

Website bán hàng **full-stack** cho thương hiệu **NEA Stationery** (văn phòng phẩm, dụng cụ học tập, bút viết, sổ tay, phụ kiện) – phong cách tối giản Hàn Quốc, màu kem sữa / be / pastel Morandi. Giao diện tiếng Việt, tiền tệ VND, múi giờ Asia/Ho_Chi_Minh, tối ưu trải nghiệm mobile.

> Trạng thái tiến độ & kết quả kiểm thử thực tế: xem [`PROJECT_STATUS.md`](./PROJECT_STATUS.md)
> Kiến trúc hệ thống: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)

---

## 1. Tính năng chính

**Cửa hàng (khách hàng)**
- Trang chủ (banner, danh mục nổi bật, sản phẩm mới / bán chạy / khuyến mãi, bộ sưu tập, mua nhiều giảm giá).
- Tất cả sản phẩm, trang danh mục, khuyến mãi, bán chạy, mới về, tìm kiếm.
- Tìm kiếm tiếng Việt **có dấu và không dấu**, gợi ý sản phẩm khi nhập; lọc theo danh mục, giá, màu sắc, tồn kho, khuyến mãi; sắp xếp & phân trang.
- Chi tiết sản phẩm: phóng to ảnh, vuốt ảnh trên mobile, video (lazy, `preload=none`), chọn phân loại đổi giá/ảnh/tồn kho, số lượng, thêm giỏ, mua ngay, yêu thích, chia sẻ, đánh giá (chờ duyệt), sản phẩm liên quan, JSON-LD Product.
- Giỏ hàng & thanh toán **không cần tài khoản**: tỉnh/thành, phí ship theo khu vực + khối lượng + ngưỡng miễn phí, mã giảm giá (%, tiền, freeship), mua nhiều giảm giá tự động (2–3: 3%, 4–9: 5%, ≥10: 10%).
- Thanh toán: **COD**, **chuyển khoản VietQR** (gửi minh chứng, admin xác nhận), **payOS** (adapter thật + chế độ thử nghiệm có kiểm soát ở dev), khung adapter VNPay / MoMo / ZaloPay.
- Trang xác nhận đơn, tra cứu đơn bằng mã đơn + SĐT, tự hủy đơn khi chưa đóng gói.
- Đăng ký / đăng nhập / quên & đặt lại mật khẩu / đổi mật khẩu; tài khoản, sổ địa chỉ, lịch sử mua hàng, sản phẩm yêu thích.
- Giới thiệu, liên hệ, 4 trang chính sách (bảo mật, đổi trả, vận chuyển, thanh toán), 404.
- SEO: metadata động, Open Graph, canonical, JSON-LD, breadcrumb, `sitemap.xml`, `robots.txt`.

**Quản trị (`/admin`)**
- Dashboard: doanh thu theo ngày/tuần/tháng/năm (biểu đồ), lợi nhuận dự kiến (chỉ người có quyền xem giá nhập), đơn theo trạng thái, COD chưa đối soát, phương thức thanh toán, top bán chạy, sắp hết hàng.
- Sản phẩm: CRUD, nháp, hẹn giờ đăng, nhân bản, ẩn/ngừng kinh doanh, biến thể (SKU/giá/tồn/ảnh riêng), media kéo-thả sắp xếp + chọn ảnh đại diện + gán ảnh theo phân loại, video giới thiệu, sản phẩm liên quan, SEO; import/export CSV; chỉnh giá/tồn kho hàng loạt.
- Danh mục (cha/con, nổi bật, ẩn/hiện), thương hiệu.
- Kho: tồn theo SKU, nhập/xuất/điều chỉnh/kiểm kê, lịch sử thay đổi, cảnh báo sắp hết; giữ tồn khi tạo đơn, hoàn kho khi hủy, chống bán vượt tồn.
- Đơn hàng: 10 trạng thái, lịch sử trạng thái, ghi chú nội bộ, mã vận đơn, xác nhận thanh toán CK/COD, in phiếu đóng gói & phiếu giao hàng, export CSV (Excel), lọc theo mã/khách/SĐT/ngày/trạng thái/thanh toán.
- Khách hàng: danh sách, lịch sử mua, tổng chi tiêu, ghi chú chăm sóc.
- Khuyến mãi: mã giảm giá (%, tiền, freeship; theo sản phẩm/danh mục; giới hạn lượt & mỗi khách; thời gian), chương trình (PRODUCT / CATEGORY / COMBO / BULK / GIFT), cấu hình tier mua nhiều giảm giá.
- Thư viện Media: upload nhiều ảnh (Sharp → WebP nhiều kích thước < 2MB), video MP4/WebM (≤ 30MB, tạo poster bằng FFmpeg), copy URL, xóa an toàn.
- Duyệt & trả lời đánh giá.
- Giao diện & nội dung: logo, favicon, màu thương hiệu, banner, thông báo, hotline, mạng xã hội, danh mục/sản phẩm nổi bật, footer, giới thiệu, nội dung 4 trang chính sách.
- Cài đặt: phí vận chuyển theo khu vực/khối lượng/ngưỡng freeship, bật/tắt phương thức thanh toán, hạn mức COD, thời gian hết hạn thanh toán, tài khoản ngân hàng VietQR, giới hạn ảnh/video, ngưỡng cảnh báo kho.
- Nhân viên & phân quyền (5 vai trò, 17 quyền), khóa/mở tài khoản, đặt lại mật khẩu; nhật ký hoạt động quản trị (che thông tin bí mật).

---

## 2. Công nghệ

| Thành phần | Lựa chọn |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 3, shadcn/ui (Radix UI), lucide-react, sonner, Recharts |
| Backend | Next.js Route Handlers (`/api/*`) |
| Database | PostgreSQL 18 |
| ORM | Prisma 6 |
| Auth | Auth.js v5 (NextAuth beta) Credentials + JWT, bcryptjs |
| Media | Local Storage (dev) / S3-compatible (prod), Sharp, FFmpeg |
| Test | Vitest (unit/integration), Playwright (E2E) |
| Deploy | Docker (multi-stage, standalone), Docker Compose |

---

## 3. Chạy nhanh trên macOS (Apple Silicon)

**Yêu cầu:** Node.js ≥ 20.12 (đã thử với 22.9), PostgreSQL ≥ 16 (Homebrew `postgresql@18`, Postgres.app hoặc Docker), FFmpeg (tùy chọn – tạo poster video).

```bash
npm install
cp .env.example .env          # đổi AUTH_SECRET thành chuỗi ngẫu nhiên dài
bash scripts/start-local.sh   # dựng Postgres local (cổng 5433) + migrate + seed + chạy dev
```

Hoặc thủ công từng bước:

```bash
# 1) Database local trong ./.pgdata, cổng 5433 (không đụng dữ liệu Postgres khác trên máy)
PGBIN=/opt/homebrew/opt/postgresql@18/bin
mkdir -p .pgdata
$PGBIN/initdb -D .pgdata -U postgres --encoding=UTF8 --locale=C -A trust
printf "port = 5433\nunix_socket_directories = '/tmp'\n" >> .pgdata/postgresql.conf
$PGBIN/pg_ctl -D .pgdata -l .pgdata/server.log start
$PGBIN/psql -p 5433 -U postgres -h localhost -c "CREATE DATABASE nea_stationery;"

# 2) Cài đặt & chạy
npm install
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run dev          # http://localhost:3000
```

Mở website: **http://localhost:3000** · Quản trị: **http://localhost:3000/admin** · Health: `/api/health`

### Tài khoản mẫu (chỉ dùng ở môi trường phát triển)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| SUPER_ADMIN | `admin@nea.local` (hoặc `SEED_ADMIN_EMAIL`) | `NeaAdmin@2026` (hoặc `SEED_ADMIN_PASSWORD`) |
| Nhân viên bán hàng | `sales@nea.local` | `NeaSales@2026` |
| Nhân viên kho | `warehouse@nea.local` | `NeaKho@2026` |
| Nhân viên xử lý đơn | `orders@nea.local` | `NeaDon@2026` |
| Khách hàng mẫu | `khachhang@nea.local` | `NeaKhach@2026` |

Mã giảm giá mẫu: `NEA10` (10%, đơn từ 150k, tối đa 30k), `GIAM20K` (20k, đơn từ 99k), `FREESHIP` (đơn từ 100k), `SOTAY15`, `COMBO50`.

> ⚠️ **Không dùng tài khoản/mật khẩu mẫu ở production.** Đổi mật khẩu admin và xóa/khóa các tài khoản demo trước khi go-live.

---

## 4. Biến môi trường

Xem đầy đủ trong [`.env.example`](./.env.example). Các nhóm chính:

- `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, `TZ=Asia/Ho_Chi_Minh`, `CRON_SECRET`.
- Media: `STORAGE_DRIVER=local|s3`, `UPLOAD_DIR`, `MAX_UPLOAD_IMAGE_MB=2`, `MAX_UPLOAD_VIDEO_MB=30`, `S3_*`.
- Thanh toán: `PAYMENT_TEST_MODE` (chỉ bật ở dev), `PAYOS_CLIENT_ID/API_KEY/CHECKSUM_KEY`, `VNPAY_*`, `MOMO_*`, `ZALOPAY_*`.
- Docker Compose: `POSTGRES_USER/PASSWORD/DB`, `APP_PORT`.

**Quy tắc bảo mật:** không commit `.env`; không nhập API key trên giao diện admin (chỉ đọc từ biến môi trường); không bật `PAYMENT_TEST_MODE` ở production.

---

## 5. Lệnh thường dùng

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy dev server (cổng 3000) |
| `npm run build && npm run start` | Build & chạy production trên máy |
| `npm run typecheck` | Kiểm tra TypeScript |
| `npm run db:migrate` / `db:deploy` | Tạo migration (dev) / áp dụng migration (prod) |
| `npm run db:seed` | Seed dữ liệu mẫu (idempotent phần catalog) |
| `npm run db:reset` | Reset DB + seed lại từ đầu |
| `npm run db:clear-sample` | **Xóa toàn bộ dữ liệu mẫu** (sản phẩm, đơn, coupon, banner, review, media mẫu) |
| `npm test` | Chạy Vitest (unit + integration, cần DB đang chạy) |
| `npm run test:e2e` | Chạy Playwright E2E (cần `npm run build` trước; tự chạy `npm run start`) |
| `npm run backup` | Backup DB + media vào `backups/` |
| `npm run restore -- backups/nea-db-....sql.gz [media.tar.gz]` | Khôi phục |

---

## 6. Cấu trúc thư mục (rút gọn)

```
prisma/            schema.prisma, migrations/, seed.ts
scripts/           start-local.sh, backup.sh, restore.sh, clear-sample.ts
src/
  app/
    (shop)/        toàn bộ trang khách hàng (SSR, SEO)
    (auth)/        đăng nhập, đăng ký, quên/đặt lại mật khẩu
    admin/         Dashboard quản trị (layout sidebar, bảo vệ RBAC)
    api/           Route Handlers: products, cart, orders, coupons, shipping,
                   payments (webhook/mock/expire), admin/*, uploads, health
    sitemap.ts, robots.ts, not-found.tsx
  components/      ui/ (shadcn), shop/, admin/
  lib/             db, auth, rbac, orders, inventory, coupons, pricing, cart,
                   payments/*, shipping/*, media, storage, settings, catalog...
  middleware.ts    bảo vệ /admin, /tai-khoan, /api/admin, /api/account
tests/             unit/, integration/, e2e/, helpers/
docs/              ARCHITECTURE, DEPLOYMENT, PAYMENTS, STORAGE, ADMIN_GUIDE
Dockerfile, docker-compose.yml, docker-entrypoint.sh, README.md, PROJECT_STATUS.md
```

---

## 7. Dữ liệu mẫu & đưa vào kinh doanh thật

- Toàn bộ dữ liệu seed gắn cờ `isSample = true` (sản phẩm, biến thể, ảnh, video, đơn, khách, mã giảm giá, khuyến mãi, tier, banner, review).
- Hình ảnh/video mẫu được **sinh cục bộ bằng Sharp/FFmpeg** (placeholder hợp pháp, không dùng ảnh có bản quyền).
- Trước khi kinh doanh thật:
  1. `npm run db:clear-sample` (xóa sạch dữ liệu mẫu + media mẫu, giữ tài khoản nhân viên & cài đặt).
  2. Cập nhật thông tin ngân hàng, hotline, địa chỉ, banner, chính sách trong `/admin`.
  3. Đổi mật khẩu admin, khóa/xóa tài khoản demo (`sales@`, `warehouse@`, `orders@`, `khachhang@nea.local`).
  4. Tắt `PAYMENT_TEST_MODE`, cấu hình API key thanh toán thật, đặt `NEXT_PUBLIC_SITE_URL` đúng tên miền HTTPS.
  5. Xem checklist đầy đủ trong [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

---

## 8. Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Kiến trúc, quyết định thiết kế, luồng đặt hàng, bảo mật, tìm kiếm tiếng Việt |
| [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) | Triển khai production: Docker Compose, tên miền + HTTPS, migration, cron, backup/restore, checklist go-live |
| [`docs/PAYMENTS.md`](./docs/PAYMENTS.md) | Cấu hình COD, VietQR, payOS (sandbox/production), webhook, chế độ thử nghiệm, VNPay/MoMo/ZaloPay |
| [`docs/STORAGE.md`](./docs/STORAGE.md) | Local Storage & S3-compatible, pipeline Sharp/FFmpeg, giới hạn upload, backup media |
| [`docs/ADMIN_GUIDE.md`](./docs/ADMIN_GUIDE.md) | Hướng dẫn sử dụng trang quản trị theo từng chức năng |
| [`PROJECT_STATUS.md`](./PROJECT_STATUS.md) | Tiến độ, chức năng, kết quả kiểm thử thực tế |

---

## 9. Kiểm thử

```bash
npm test            # Vitest: unit (giá, tier, tìm kiếm, chữ ký payOS, CSV) + integration DB thật (53 test)
npm run build
npm run test:e2e    # Playwright: luồng mua hàng COD + tra cứu + phân quyền admin (13 test)
```

> Kết quả Lighthouse/đo hiệu năng và các giới hạn đã biết được ghi trung thực trong `PROJECT_STATUS.md`.

---

## 10. Lưu ý bảo mật & vận hành

- Mật khẩu băm bcrypt (cost 12); session JWT httpOnly; phân quyền kiểm tra ở middleware **và** từng API admin.
- Giá, khuyến mãi, phí ship, tồn kho **luôn tính lại ở server**; không tin dữ liệu giá từ client.
- Webhook thanh toán xác thực chữ ký HMAC, đối chiếu mã đơn + số tiền, chống trùng lặp bằng `providerTxnId` unique; không đánh dấu đã thanh toán dựa vào URL chuyển hướng.
- Upload: kiểm tra MIME + magic bytes + dung lượng, đổi tên ngẫu nhiên, không lưu Base64 trong DB.
- Rate limit các endpoint nhạy cảm (đăng nhập, đăng ký, tra cứu đơn, áp mã, webhook, upload).
- Không ghi mật khẩu/token/API key vào log hay AuditLog (tự động che `[REDACTED]`).
- Hỗ trợ HTTPS ở production (reverse proxy/Caddy/Nginx/Cloudflare – xem `docs/DEPLOYMENT.md`).

# Kiến trúc hệ thống – NEA Stationery

## 1. Tổng quan

Website thương mại điện tử full-stack chạy trên một ứng dụng Next.js 15 (App Router):

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Trình duyệt (Khách / Admin)                  │
│        Next.js App Router – React Server Components + Client         │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ HTTPS / fetch
┌───────────────────────────────▼─────────────────────────────────────┐
│                     Next.js 15 (Node runtime)                        │
│  ┌──────────────┐ ┌───────────────┐ ┌──────────────┐ ┌───────────┐  │
│  │  Pages / RSC │ │ Route Handlers │ │ Auth.js v5   │ │ Middleware │  │
│  │  (storefront │ │ /api/*         │ │ JWT session  │ │ RBAC guard │  │
│  │   + /admin)  │ │                │ │ + RBAC       │ │            │  │
│  └──────────────┘ └───────┬───────┘ └──────┬───────┘ └───────────┘  │
│                            │                │                        │
│  ┌─────────────────────────▼────────────────▼─────────────────────┐ │
│  │                    Domain / Service layer                       │ │
│  │  catalog · cart · pricing · order · inventory · coupon ·        │ │
│  │  shipping (Adapter) · payment (Adapter) · media · audit         │ │
│  └─────────────────────────┬────────────────┬──────────────────────┘ │
└────────────────────────────┼────────────────┼────────────────────────┘
                             │ Prisma         │ Storage Adapter
                  ┌──────────▼───────┐  ┌─────▼──────────────────────┐
                  │ PostgreSQL 18    │  │ Local (dev) / S3-compatible │
                  │ (transaction)    │  │ (production) + Sharp resize │
                  └──────────────────┘  └────────────────────────────┘
```

## 2. Cấu trúc thư mục

```
.
├── prisma/
│   ├── schema.prisma          # Toàn bộ mô hình dữ liệu
│   ├── migrations/            # Migration (git-tracked)
│   └── seed.ts                # Seed 50 sản phẩm mẫu + dữ liệu mẫu
├── public/
│   ├── uploads/               # Media local (dev) – bị gitignore, giữ .gitkeep
│   ├── robots.txt (route)     # Sinh động qua app/robots.ts
│   └── ...
├── scripts/
│   ├── start-local.sh         # Khởi động cluster Postgres local + app
│   ├── backup.sh              # Backup DB (pg_dump) + media
│   ├── restore.sh             # Restore DB + media
│   └── clear-sample.ts        # Xóa dữ liệu mẫu
├── src/
│   ├── app/
│   │   ├── (shop)/            # Nhóm route khách hàng (layout storefront)
│   │   │   ├── page.tsx                    # Trang chủ
│   │   │   ├── san-pham/                   # Tất cả sản phẩm, [slug], danh-muc/[slug]
│   │   │   ├── tim-kiem/                   # Tìm kiếm
│   │   │   ├── khuyen-mai/ ban-chay/ moi/  # Trang danh sách đặc biệt
│   │   │   ├── gio-hang/ thanh-toan/       # Giỏ hàng, checkout
│   │   │   ├── don-hang/[code]/            # Xác nhận đơn hàng
│   │   │   ├── tra-cuu-don-hang/           # Tra cứu đơn
│   │   │   ├── tai-khoan/                  # Tài khoản, lịch sử, yêu thích
│   │   │   ├── gioi-thieu/ lien-he/
│   │   │   └── chinh-sach/[slug]/          # Bảo mật, đổi trả, vận chuyển, thanh toán
│   │   ├── (auth)/dang-nhap/ dang-ky/ quen-mat-khau/
│   │   ├── admin/             # Admin Dashboard (layout sidebar)
│   │   │   ├── page.tsx                    # Tổng quan
│   │   │   ├── san-pham/ ... danh-muc/ kho/ don-hang/ khach-hang/
│   │   │   ├── khuyen-mai/ media/ giao-dien/ cai-dat/ nhan-vien/ nhat-ky/
│   │   ├── api/               # Route Handlers (REST)
│   │   │   ├── auth/[...nextauth]/
│   │   │   ├── products/ search/ cart/ coupons/ shipping/
│   │   │   ├── orders/ (create, lookup, cancel, payment-proof)
│   │   │   ├── payments/ (create, webhook/[provider])
│   │   │   ├── reviews/ wishlist/ account/
│   │   │   ├── uploads/[...path]/          # Phục vụ file từ local storage
│   │   │   └── admin/...                   # Toàn bộ API quản trị (yêu cầu quyền)
│   │   ├── sitemap.ts robots.ts opengraph-image? manifest.ts
│   │   └── layout.tsx globals.css
│   ├── components/
│   │   ├── ui/                # shadcn/ui components
│   │   ├── shop/              # Header, Footer, ProductCard, Gallery...
│   │   └── admin/             # Sidebar, Charts, DataTable, MediaManager...
│   ├── lib/
│   │   ├── db.ts              # Prisma client singleton
│   │   ├── auth.ts            # Auth.js config
│   │   ├── rbac.ts            # Roles & permissions
│   │   ├── pricing.ts         # Tính giá, khuyến mãi, mua nhiều giảm giá
│   │   ├── search.ts          # Tìm kiếm tiếng Việt có/không dấu
│   │   ├── cart.ts            # Logic giỏ hàng (server-side pricing)
│   │   ├── orders.ts          # Tạo đơn hàng trong transaction
│   │   ├── inventory.ts       # Giữ/hoàn tồn kho, giao dịch kho
│   │   ├── coupons.ts         # Validate mã giảm giá
│   │   ├── shipping/          # Shipping Adapter (manual, weight, region)
│   │   ├── payments/          # Payment Adapter (cod, bank_transfer, payos...)
│   │   ├── media.ts           # Storage Adapter + Sharp pipeline
│   │   ├── settings.ts        # Cài đặt giao diện/hệ thống từ DB
│   │   ├── rate-limit.ts      # Rate limiter in-memory
│   │   ├── validation.ts      # Zod schemas
│   │   └── utils.ts, format.ts
│   └── middleware.ts          # Bảo vệ /admin và /api/admin
├── tests/                     # Vitest (unit/integration) + Playwright e2e
├── docs/                      # Tài liệu triển khai, thanh toán, lưu trữ, quản trị
├── Dockerfile, docker-compose.yml, .env.example, README.md
└── PROJECT_STATUS.md
```

## 3. Các quyết định thiết kế chính

### 3.1 Database
- **Chuẩn hóa** với khóa chính `cuid()`/UUID, khóa ngoại, index trên các cột truy vấn thường xuyên (slug, sku, status, createdAt, categoryId, orderCode, phone...).
- **Lưu snapshot** tên sản phẩm, SKU, tên biến thể, giá tại thời điểm đặt hàng trong `OrderItem` để thay đổi sản phẩm sau không ảnh hưởng đơn cũ.
- **Tồn kho**: `Inventory` theo từng variant (unique variantId) + `InventoryTransactions` ghi lịch sử nhập/xuất/giữ/hoàn. Cột `reserved` để giữ chỗ khi đặt hàng; `quantity` là tồn thực có thể bán = `quantity - reserved`. Dùng transaction + cập nhật có điều kiện (`WHERE stock >= qty`) để chống bán vượt tồn.
- **Đơn hàng**: trạng thái enum đầy đủ (PENDING_PAYMENT → ... → COMPLETED / CANCELLED / RETURNED / REFUNDED) + `OrderStatusHistory`.
- **Mã giảm giá/khuyến mãi**: `Coupon` (PERCENT, FIXED, FREE_SHIPPING), `Promotion` (PRODUCT/CATEGORY/COMBO/BULK), `TierDiscount` cấu hình mua nhiều giảm giá (2–3: 3%, 4–9: 5%, ≥10: 10%), `GiftRule` quà tặng theo giá trị đơn.
- **Thanh toán**: `Payment` 1-1 với Order (phương thức, trạng thái, số tiền, mã giao dịch), `PaymentTransactions` ghi mọi sự kiện (tạo link, webhook, xác nhận thủ công) với `providerTxnId` unique để chống webhook trùng lặp.

### 3.2 Bảo mật
- Validate mọi input bằng Zod ở Route Handler; Prisma parameterized queries chống SQL Injection.
- Mật khẩu băm bằng `bcryptjs` (cost 12). Session JWT httpOnly cookie (Auth.js v5).
- Middleware + kiểm tra lại ở từng API admin (defense in depth). RBAC theo permission.
- Rate limit cho login, đăng ký, tra cứu đơn, áp mã, webhook.
- Upload: kiểm tra MIME + magic bytes + dung lượng; đổi tên file ngẫu nhiên; không thực thi file; phục vụ qua route có kiểm soát path traversal.
- Webhook: xác thực chữ ký HMAC (payOS), kiểm tra orderCode + amount, idempotent theo `providerTxnId`.
- Không tin giá trị frontend gửi lên: mọi tính toán giá/khuyến mãi/phí ship thực hiện lại ở server.

### 3.3 Thanh toán (Payment Adapter)
Interface `PaymentProvider`:
```ts
interface PaymentProvider {
  id: 'cod' | 'bank_transfer' | 'payos' | 'vnpay' | 'momo' | 'zalopay';
  createPayment(ctx): Promise<CreatePaymentResult>;
  verifyWebhook(req): Promise<WebhookResult>;
  queryStatus?(ref): Promise<PaymentStatus>;
}
```
- `cod`: tạo đơn ngay, payment UNPAID, theo dõi COD chưa đối soát.
- `bank_transfer`: trả về thông tin VietQR (sử dụng ảnh VietQR công khai qua `img.vietqr.io` cấu hình trong admin), nội dung CK = mã đơn; khách upload minh chứng; admin xác nhận.
- `payos`: triển khai adapter thật theo tài liệu payOS v2 bằng biến môi trường (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`). Nếu chưa cấu hình → chế độ `sandbox-simulated` **chỉ khi** `PAYMENT_TEST_MODE=true`: tạo trang mô phỏng riêng, ghi rõ là giao dịch thử nghiệm, không ghi nhận doanh thu thật (đánh dấu `isTest=true`); mặc định không bật.
- `vnpay/momo/zalopay`: khung adapter với cấu hình env, trả lỗi rõ ràng "chưa cấu hình" nếu thiếu.

### 3.4 Shipping Adapter
`ShippingProvider` interface, mặc định `ManualShippingProvider` tính phí theo: khu vực (tỉnh/thành), khối lượng, ngưỡng miễn phí vận chuyển; cấu hình trong DB Settings. Sẵn sàng cắm GHN/GHTK/Viettel Post sau.

### 3.5 Media
- Local storage `public/uploads/{products,reviews,banners,videos}` ở dev; S3-compatible adapter khi có env `S3_*`.
- Sharp: resize nhiều kích thước (thumbnail 300, card 600, detail 1200, large 1600), chuyển WebP chất lượng ~82, đảm bảo < 2MB, tạo LQIP blur nhỏ (base64 nhỏ lưu kèm trong bảng ProductImages? – chỉ lưu chuỗi blur bé, không lưu ảnh gốc Base64).
- Video: MP4/WebM ≤ 30MB (cấu hình DB), ffmpeg tạo thumbnail JPG/WebP; không autoplay khi tải trang.
- Không lưu Base64 ảnh/video trong DB.

### 3.6 SEO & hiệu năng
- SSR/ISR cho trang chủ, danh mục, chi tiết sản phẩm; metadata động (title, description, OG, canonical), JSON-LD Product + BreadcrumbList, sitemap.ts, robots.ts.
- Phân trang server-side (mặc định 12–24 sản phẩm/trang), select tối ưu, index DB.
- Ảnh dùng `next/image` với kích thước phù hợp, lazy loading; video `preload="none"` + poster.

### 3.7 Tìm kiếm tiếng Việt
- Lưu thêm cột `searchText` (slug không dấu + tên gốc) chuẩn hóa bằng hàm bỏ dấu tiếng Việt; truy vấn `contains` không phân biệt hoa thường; index trigram (`pg_trgm`) nếu có. Gợi ý nhanh qua `/api/search/suggest`.

### 3.8 Dữ liệu mẫu
- Mọi bản ghi seed gắn `isSample = true`, có script xóa sạch (`scripts/clear-sample.ts`).

## 4. Biến môi trường chính

Xem `.env.example` – gồm `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, cấu hình storage local/S3, payOS/VNPay/MoMo/ZaloPay, `PAYMENT_TEST_MODE`.

## 5. Luồng đặt hàng (server-side)

1. Client gửi `{ items: [{variantId, quantity}], couponCode?, shippingInfo, paymentMethod }` tới `POST /api/orders`.
2. Server trong `prisma.$transaction`:
   - Khóa/đọc variant + inventory, kiểm tra tồn khả dụng (`quantity - reserved >= qty`).
   - Tính lại đơn giá theo DB (giá khuyến mãi), tổng theo sản phẩm, áp tier discount "mua nhiều giảm giá", áp coupon (kiểm tra hạn, lượt dùng, điều kiện, tính lại phần giảm).
   - Tính phí ship qua Shipping Adapter (theo khu vực, khối lượng, miễn phí).
   - Tạo Order + OrderItems (snapshot) + Payment + OrderStatusHistory.
   - Tăng `reserved` tồn kho (hoặc trừ thẳng với COD) + ghi InventoryTransactions.
   - Cập nhật lượt dùng coupon.
3. Trả về mã đơn hàng + thông tin thanh toán (VietQR / link payOS / COD).
4. Webhook/admin xác nhận thanh toán → cập nhật Payment + Order, trừ kho thực, ghi lịch sử.
5. Hủy đơn → hoàn kho theo quy tắc, ghi lịch sử.

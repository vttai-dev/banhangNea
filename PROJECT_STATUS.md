# PROJECT_STATUS – NEA Stationery E-commerce

> Trạng thái tiến độ dự án. File này được cập nhật sau mỗi giai đoạn.
> Cập nhật lần cuối: Giai đoạn 15 – Hoàn thiện, báo cáo tổng kết (2026-12-20, Asia/Ho_Chi_Minh).

## 1. Thông tin dự án

| Hạng mục | Giá trị |
|---|---|
| Thương hiệu | NEA Stationery |
| Lĩnh vực | Văn phòng phẩm, dụng cụ học tập, bút viết, sổ tay, phụ kiện |
| Ngôn ngữ / Tiền tệ | Tiếng Việt / VND |
| Múi giờ | Asia/Ho_Chi_Minh |
| Phong cách | Minimalist, Korean, Instagram, Morandi |
| Stack | Next.js 15.5.31 (App Router) + React 19 + TypeScript 5 + Tailwind CSS 3.4 + shadcn/ui (Radix) + Prisma 6.19.3 + PostgreSQL 18.7 + Auth.js v5 (next-auth 5.0.0-beta.32) + Sharp 0.34 + FFmpeg + Recharts 3 |
| Môi trường local | macOS arm64, Node v22.9.0, npm 10.8.3, PostgreSQL Homebrew 18.7 (cluster riêng `./.pgdata`, cổng 5433), FFmpeg có sẵn, Git 2.55.0 |
| Docker | **Chưa cài trên máy này** → đã viết `Dockerfile`/`docker-compose.yml` nhưng chưa chạy thử (xem mục 8) |

## 2. Trạng thái các giai đoạn

| # | Giai đoạn | Trạng thái |
|---|---|---|
| 1 | Kiểm tra môi trường | ✅ Hoàn thành |
| 2 | Kiến trúc, cấu trúc thư mục, PROJECT_STATUS.md | ✅ Hoàn thành |
| 3 | Khởi tạo Next.js + dependencies | ✅ Hoàn thành |
| 4 | Prisma schema + migration `init` | ✅ Hoàn thành |
| 5 | Auth.js + RBAC + middleware + API đăng ký/quên mật khẩu | ✅ Hoàn thành |
| 6 | API backend (sản phẩm, tìm kiếm, giỏ hàng, đơn hàng, kho, khuyến mãi, vận chuyển, admin) | ✅ Hoàn thành |
| 7 | Payment Adapter (COD, VietQR, payOS, VNPay, MoMo, ZaloPay) + webhook + chống trùng lặp + test mode | ✅ Hoàn thành |
| 8 | Media Manager (Sharp WebP, thumbnail, LQIP, video FFmpeg, S3/local adapter) | ✅ Hoàn thành |
| 9 | Giao diện khách hàng (đầy đủ các trang theo yêu cầu) | ✅ Hoàn thành |
| 10 | Admin Dashboard (đầy đủ các mục quản trị) | ✅ Hoàn thành |
| 11 | Seed dữ liệu mẫu 50 sản phẩm | ✅ Hoàn thành |
| 12 | Kiểm thử: Vitest 53 test + Playwright 13 test | ✅ Hoàn thành (đạt toàn bộ) |
| 13 | Sửa lỗi, typecheck/build, khởi động local, health check | ✅ Hoàn thành |
| 14 | Docker, scripts, tài liệu (README, DEPLOYMENT, PAYMENTS, STORAGE, ADMIN_GUIDE) | ✅ Hoàn thành |
| 15 | Cập nhật PROJECT_STATUS.md & báo cáo | ✅ Hoàn thành |

## 3. Chức năng đã hoàn thành

### 3.1 Cửa hàng (khách hàng)
- Trang chủ: banner carousel, cam kết, danh mục nổi bật (cấu hình từ admin), bộ sưu tập/khuyến mãi, sản phẩm nổi bật, sản phẩm mới, khối mua nhiều giảm giá, bán chạy, đang giảm giá, CTA.
- Danh sách: `/san-pham`, `/danh-muc/[slug]`, `/khuyen-mai`, `/ban-chay`, `/moi`, `/tim-kiem?q=`; lọc theo danh mục, khoảng giá, màu sắc, tồn kho, khuyến mãi; sắp xếp (nổi bật, bán chạy, mới, giá, đánh giá, tên); phân trang 12/trang; tìm kiếm tiếng Việt **có dấu/không dấu** (normalize + `searchText`); gợi ý sản phẩm debounce khi nhập.
- Chi tiết sản phẩm `/san-pham/[slug]`: gallery ảnh nhiều kích thước + LQIP + zoom (di chuột/nhấn) + vuốt trên mobile + thumbnail; video `preload=none` + poster; chọn phân loại đổi giá/tồn kho/ảnh; số lượng; thêm giỏ (sheet trượt); mua ngay; yêu thích (cần đăng nhập); chia sẻ (Web Share/copy); mô tả HTML được lọc; đánh giá đã duyệt + form gửi đánh giá (chờ duyệt); sản phẩm liên quan; JSON-LD Product + BreadcrumbList; metadata/OG/canonical động.
- Giỏ hàng `/gio-hang`: giỏ lưu DB theo cookie httpOnly, đồng bộ với tài khoản khi đăng nhập; cập nhật số lượng/xóa; áp mã giảm giá (báo lỗi/hợp lệ); hiển thị giảm mua nhiều, tiến độ freeship.
- Thanh toán `/thanh-toan`: mua không cần đăng nhập; validate; chọn tỉnh/thành (34 tỉnh thành), phí ship theo khu vực + khối lượng + ngưỡng miễn phí; mã giảm giá; chọn phương thức (theo cấu hình admin + trạng thái cấu hình key); tạo đơn qua `/api/orders` (server tính lại toàn bộ giá/tồn/mã/ship).
- Đơn hàng `/don-hang/[code]`: mã đơn, tiến trình trạng thái, hướng dẫn thanh toán (VietQR + copy + upload minh chứng; payOS checkout/link test; COD), tự hủy đơn khi chưa đóng gói, làm mới trạng thái, lịch sử trạng thái, địa chỉ, tổng tiền.
- Tra cứu đơn `/tra-cuu-don-hang` (mã đơn + SĐT, rate limit).
- Xác thực: đăng nhập, đăng ký (tự đăng nhập), quên mật khẩu (token hash SHA-256, hạn 30 phút; dev trả link đặt lại + ghi log vì chưa tích hợp SMTP), đặt lại mật khẩu, đổi mật khẩu.
- Tài khoản `/tai-khoan`: thông tin cá nhân, đổi mật khẩu, sổ địa chỉ; `/tai-khoan/lich-su-mua-hang`; `/tai-khoan/yeu-thich`.
- Trang tĩnh: giới thiệu, liên hệ (gửi qua `mailto` – chưa có backend lưu liên hệ), 4 trang chính sách từ DB, trang 404, trang mô phỏng thanh toán thử nghiệm.
- SEO: `sitemap.xml`, `robots.txt` (chặn /admin, /gio-hang, /thanh-toan, /don-hang, /tai-khoan, /api), metadata, OG, JSON-LD, canonical, breadcrumb.
- Responsive mobile-first (menu trượt, thanh tìm kiếm riêng mobile, lưới 2 cột).

### 3.2 Quản trị `/admin`
- Bảo vệ: middleware chặn chưa đăng nhập (→ `/dang-nhap`) & không phải nhân viên (→ `/`); từng API kiểm tra `requireStaff(permission)`; trang Cài đặt/Nhân viên/Nhật ký redirect nếu thiếu quyền.
- Dashboard: doanh thu kỳ (ngày/7 ngày/tháng/năm) + biểu đồ area, doanh thu hôm nay/tháng/năm, lợi nhuận dự kiến (theo quyền xem giá nhập), tổng đơn, chờ xử lý, đã giao, đã hủy, biểu đồ tròn phương thức thanh toán, COD chưa đối soát (số đơn + tiền), top bán chạy, SKU sắp hết hàng, khách hàng; **loại giao dịch `isTest` khỏi doanh thu**.
- Sản phẩm: danh sách lọc/tìm/phân trang; tạo/sửa đầy đủ trường (tên, slug, SKU, danh mục, thương hiệu, mô tả, giá bán/gốc/KM/giá nhập ẩn theo quyền, khối lượng/kích thước, tags, SEO, trạng thái nháp/hẹn giờ/kinh doanh/hết hàng/ngừng kinh doanh, nổi bật, sản phẩm liên quan); biến thể nhiều dòng (SKU, màu, kích thước, mẫu mã, giá riêng, tồn riêng, bật/tắt); Media Manager (upload nhiều ảnh, kéo-thả sắp xếp, chọn ảnh đại diện, gán ảnh theo phân loại, video + poster); nhân bản (nháp); xóa có kiểm tra đơn đang xử lý; bulk chỉnh giá/tồn kho; import CSV + export CSV.
- Danh mục: CRUD, cha/con, nổi bật, ẩn/hiện, chặn xóa khi còn sản phẩm/con. Thương hiệu: API list/create (dùng trong form sản phẩm; chưa có trang quản trị riêng cho thương hiệu).
- Kho: tồn theo SKU, giữ chỗ/khả dụng, lọc sắp hết, nhập/xuất/điều chỉnh/kiểm kê (chặn thấp hơn số đang giữ), lịch sử giao dịch kho.
- Đơn hàng: lọc/tìm theo mã–tên–SĐT–email, trạng thái đơn, trạng thái & phương thức thanh toán, khoảng ngày; chi tiết đơn (sản phẩm, giá nhập, lợi nhuận gộp ước tính, thanh toán + minh chứng + lịch sử giao dịch, xác nhận thanh toán/COD thủ công, cập nhật trạng thái theo luồng hợp lệ, mã vận đơn/đơn vị vận chuyển, ghi chú nội bộ, lịch sử trạng thái); in phiếu đóng gói & phiếu giao hàng (A5, nút in); export CSV.
- Khách hàng: danh sách, tìm kiếm, chi tiết + lịch sử đơn + địa chỉ + ghi chú chăm sóc.
- Khuyến mãi: mã giảm giá (%, tiền, freeship; đơn tối thiểu; giảm tối đa; tổng lượt; mỗi khách; thời gian; phạm vi toàn cửa hàng/sản phẩm/danh mục; bật/khóa; xóa chặn nếu đã dùng), chương trình (PRODUCT/CATEGORY/COMBO/BULK/GIFT) với sản phẩm/danh mục/quà, tier mua nhiều giảm giá (thêm/bật/tắt/xóa).
- Media library: upload ảnh/video, xem, copy URL, xóa có kiểm tra tham chiếu (ảnh sản phẩm/banner/minh chứng).
- Đánh giá: lọc trạng thái, duyệt/ẩn (tự tính lại rating sản phẩm), trả lời.
- Giao diện & nội dung: thương hiệu (tên, tagline, logo, favicon, màu, thông báo), liên hệ & mạng xã hội, footer, giới thiệu, danh mục/sản phẩm nổi bật, banner CRUD + upload ảnh, nội dung 4 trang chính sách.
- Cài đặt: vận chuyển (phí mặc định, khu vực + từ khóa, khối lượng, freeship), thanh toán (bật/tắt 6 phương thức, hạn mức COD, thời gian hết hạn, trạng thái cấu hình key, chạy hủy đơn quá hạn), ngân hàng VietQR + xem trước QR, hệ thống (ngưỡng kho, giới hạn ảnh/video, số SP/trang, mở bán).
- Nhân viên: danh sách, thêm, đổi vai trò, khóa/mở, đặt lại mật khẩu; chặn tự khóa/tự hạ quyền và bảo đảm còn ≥1 SUPER_ADMIN.
- Nhật ký hoạt động: ghi các thao tác quản trị chính kèm IP, chi tiết đã che secret.

### 3.3 Backend / nghiệp vụ
- Database chuẩn hóa 40 model (Users, Roles, Permissions, RolePermission, Account, Session, VerificationToken, PasswordResetToken, Customers, Addresses, Categories, Brands, Products, ProductVariants, RelatedProduct, ProductImages, ProductVideos, Inventory, InventoryTransactions, Carts, CartItems, Orders, OrderItems, OrderStatusHistory, Payments, PaymentTransactions, Shipping, Coupons, CouponProduct, CouponCategory, Promotions, PromotionProduct, PromotionCategory, PromotionTier, Reviews, Wishlists, Banners, Settings, AuditLogs) + 13 enum, index, unique, FK; lưu snapshot tên/SKU/giá/giá nhập trong `OrderItem`.
- Tạo đơn trong một transaction: kiểm tra sản phẩm/tồn khả dụng → giữ chỗ tồn kho bằng SQL có điều kiện (`quantity - reserved >= qty`) chống bán vượt tồn → tiêu thụ mã giảm giá nguyên tử (`usageLimit`) → tạo Order/OrderItems/Payment/Shipping/StatusHistory → gắn Customer.
- Trạng thái đơn: 10 trạng thái với bảng chuyển hợp lệ; `DELIVERED` trừ kho thực (`SALE`), cộng `soldCount`, COD → `PAID`, cộng `totalSpent`; `CANCELLED` nhả giữ chỗ + hoàn mã; `RETURNED` nhập lại kho + hoàn tiền; `REFUNDED` xác nhận hoàn tiền. Hủy đơn của khách chỉ khi chưa đóng gói/giao.
- Hết hạn thanh toán: hủy đơn quá `expiresAt`, hoàn kho, `payment EXPIRED`; tự chạy khi tải trang liên quan + endpoint cron có `CRON_SECRET`.
- Mua nhiều giảm giá (tier): 2–3 món 3%, 4–9 món 5%, ≥10 món 10% (cấu hình DB), tính trước mã giảm giá.
- Vận chuyển: Shipping Adapter thủ công theo khu vực (từ khóa tỉnh/thành) + phụ phí 500g + freeship theo ngưỡng; sẵn sàng cắm GHN/GHTK/Viettel Post.
- Payment Adapter: `COD`, `BANK_TRANSFER` (VietQR `img.vietqr.io`, nội dung CK = mã đơn, minh chứng), `PAYOS` (tạo link thật theo API v2 + HMAC-SHA256; xác thực webhook data sort + timingSafeEqual), `VNPAY` (HMAC-SHA512), `MOMO`, `ZALOPAY` (khung tạo + xác thực webhook). `applyPaymentResult`: đối chiếu phương thức, mã đơn, **số tiền khớp tuyệt đối**, idempotent nhờ `PaymentTransaction.providerTxnId` unique, từ chối đơn đã hủy; không đánh dấu PAID theo returnUrl.
- Chế độ thử nghiệm (`PAYMENT_TEST_MODE`, chỉ dev): trang mô phỏng riêng, giao dịch `isTest = true`, không tính doanh thu/lợi nhuận thật; endpoint mock từ chối khi tắt test mode.
- Bảo mật: Zod validate mọi input; bcrypt cost 12; JWT session httpOnly; rate limit (in-memory) cho đăng ký/quên mật khẩu/suggest/giỏ/tra cứu/đơn/hủy/đánh giá/minh chứng/webhook/mock/upload; upload kiểm tra MIME + magic bytes + dung lượng, tên UUID, re-encode Sharp; lọc HTML mô tả; che secret trong AuditLog; header bảo mật (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`); không lưu Base64 ảnh/video trong DB.
- Media: Local storage `public/uploads` hoặc S3-compatible adapter (`@aws-sdk/client-s3`), Sharp xuất 4 kích thước WebP (`thumb 400 / sm 640 / md 1000 / lg 1600`), ép dung lượng < 2MB (giảm quality rồi giảm size), LQIP ~vài trăm byte, FFmpeg tạo poster video, giới hạn video 30MB đổi được trong admin.
- API health `/api/health` (kiểm tra DB).

### 3.4 Dữ liệu mẫu & vận hành
- Seed: 5 roles + 17 permissions; 5 tài khoản (admin, 3 nhân viên, 1 khách mẫu); 12 danh mục; 4 thương hiệu; **50 sản phẩm** tiếng Việt (bút gel 6, highlight 4, calligraphy 3, sổ tay A5 6, B5 4, mini A7 3, giấy ghi chú 5, bookmark 3, hộp bút 4, túi tài liệu 3, phụ kiện 5, combo 4); **120 biến thể**; **170 ảnh placeholder WebP** (sinh bằng Sharp, không dùng ảnh bản quyền); **5 video MP4** nhỏ (FFmpeg, có poster); 3 banner; 5 mã giảm giá; 5 chương trình khuyến mãi; 3 tier; 30 đánh giá (25 duyệt + 5 chờ duyệt, điểm TB đã tính); **8 đơn mẫu** tạo qua đúng nghiệp vụ (COD hoàn thành, COD đã giao, CK đã xác nhận, COD chờ xác nhận, CK chờ thanh toán, COD đã hủy, đơn khách đăng nhập…) trải ngày gần đây.
- Script `npm run db:clear-sample`: xóa toàn bộ bản ghi `isSample` + media mẫu + khách mẫu, giữ nhân viên/phân quyền/cài đặt (đã chạy thử thành công trong quá trình seed lại: xóa 50 sản phẩm, 688 tệp media).
- Script `scripts/start-local.sh`, `scripts/backup.sh`, `scripts/restore.sh` (đã kiểm chứng: backup DB 68KB + media 5.3MB; khôi phục dump vào DB tạm `nea_restore_test` thành công: 50 sản phẩm, 10 đơn).
- Docker: `Dockerfile` multi-stage (standalone, user không root, healthcheck), `docker-entrypoint.sh` (chờ DB → `prisma migrate deploy` → `node server.js`), `docker-compose.yml` (postgres:18-alpine + app + volumes `nea_pgdata`, `nea_uploads`, env production tắt test mode).
- Tài liệu: `README.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, `docs/PAYMENTS.md`, `docs/STORAGE.md`, `docs/ADMIN_GUIDE.md`, `.env.example`.

## 4. Kết quả kiểm thử thực tế

### 4.1 TypeScript & Build
| Kiểm tra | Lệnh | Kết quả |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | ✅ 0 lỗi (exit 0) |
| Production build | `npm run build` | ✅ Thành công (exit 0); trang đọc DB render động, `/chinh-sach/[slug]` & các route khác build ổn định |

### 4.2 Vitest (unit + integration với PostgreSQL thật)
Lệnh: `npx vitest run` → **5 file, 53/53 test đạt (100%)**, thời gian ~0.44s.

| File | Số test | Nội dung đã kiểm chứng |
|---|---|---|
| `tests/unit/pricing.test.ts` | 12 | Tier mua nhiều (1 → không giảm, 2–3 → 3%, 4–9 → 5%, ≥10 → 10%), thứ tự tier, giá hiệu lực/giá gốc, tính tổng tiền, làm tròn VND |
| `tests/unit/utils.test.ts` | 13 | Chuẩn hóa tiếng Việt có/không dấu, slugify, mã đơn, escape HTML, JSON an toàn, format tiền/nhãn, parser CSV (ngoặc kép, BOM) |
| `tests/unit/payments-signature.test.ts` | 9 | Chữ ký tạo payment payOS (HMAC-SHA256), xác thực webhook data sort, từ chối payload bị sửa/sai key, ký VNPay HMAC-SHA512, từ chối đầu vào thiếu |
| `tests/integration/orders.test.ts` | 13 | Tạo đơn COD (tính lại giá ở server, bỏ qua giá giả mạo, tier 3%, phí ship 22k + 5k, giữ tồn 2, snapshot OrderItem, lịch sử trạng thái, customer); từ chối mã sai/giỏ rỗng; **5 đơn song song cùng SKU tồn 3 → chỉ 3 thành công, 2 lỗi 409, reserved = 3**; hủy đơn → nhả tồn, release txn, orderCount giảm, không hủy lần 2; giao hàng CONFIRMED→PACKING→SHIPPING→DELIVERED→COMPLETED (trừ kho thực 10→8, SALE txn, payment PAID, paidAmount = 221.000, soldCount +2, totalSpent, chặn chuyển trạng thái sai); chuyển khoản (VietQR, transferContent = mã đơn, confirmPayment → PAID & PENDING_CONFIRMATION, xác nhận lại idempotent); hết hạn thanh toán (hủy, hoàn tồn, EXPIRED, đơn đã xác nhận vẫn giữ chỗ); mã giảm giá % (giảm 10k, chặn vượt usageLimit, hoàn lượt khi hủy), FIXED không giảm âm, FREE_SHIPPING, mã hết hạn/chưa mở/giới hạn mỗi khách; tier 5% trong đơn thật; freeship theo ngưỡng sau tier |
| `tests/integration/payments.test.ts` | 6 | Webhook payOS hợp lệ → PAID/PENDING_CONFIRMATION + 1 transaction; gửi lại y hệt → duplicated, không cộng tiền lần 2; chữ ký sai → không cập nhật; số tiền sai (chữ ký đúng) → từ chối; giao dịch thất bại → FAILED, đơn vẫn PENDING_PAYMENT, thử lại thành công → PAID; đơn đã hủy → từ chối; payload lỗi/thiếu → từ chối |

### 4.3 Playwright E2E (Chromium, chạy với `next start` + PostgreSQL thật)
Lệnh: `npx playwright test` → **13/13 test đạt (100%)** sau khi sửa lỗi phát hiện.

| Spec | Test | Kết quả |
|---|---|---|
| `auth-admin.spec.ts` | Khách chưa đăng nhập vào `/admin` → chuyển `/dang-nhap`; `/api/admin/dashboard` → 401 | ✅ |
| | SUPER_ADMIN đăng nhập → Dashboard có dữ liệu thật, danh sách đơn & sản phẩm mẫu hiển thị | ✅ |
| | ORDER_STAFF xem đơn được; `/admin/cai-dat`, `/admin/nhan-vien` bị chuyển về `/admin`; `/api/admin/settings` → 403 | ✅ |
| | CUSTOMER (`khachhang@nea.local`) không vào được `/admin`; `/api/admin/orders` → 401/403 | ✅ |
| | `/api/admin/products` → 401; webhook payOS chữ ký sai → 400 | ✅ |
| `storefront.spec.ts` | Trang chủ tải đúng thương hiệu/banner/khu sản phẩm | ✅ |
| | Tìm kiếm "so tay" (không dấu) và "sổ tay" (có dấu) đều ra sản phẩm | ✅ |
| | API gợi ý tìm kiếm trả sản phẩm | ✅ |
| | Chi tiết sản phẩm: chọn số lượng 2, thêm giỏ (sheet mở), trang giỏ hàng hiển thị đúng | ✅ |
| | Áp mã sai bị báo lỗi; mã `FREESHIP` được chấp nhận & hiển thị miễn phí vận chuyển | ✅ |
| | **Đặt hàng COD thành công** (form thanh toán, chọn TP.HCM, submit) → `/don-hang/NEA…`, hiển thị mã đơn + khối COD + tiền thu hộ; tra cứu bằng mã đơn + SĐT ra kết quả | ✅ |
| | Tra cứu với SĐT sai/mã không tồn tại → 404, không lộ thông tin | ✅ |
| | Responsive 390×844: mở menu mobile, thấy Danh mục, Tất cả sản phẩm, Tra cứu đơn hàng | ✅ |

### 4.4 Kiểm tra chạy local (dev server `http://localhost:3000`)
| Kiểm tra | Kết quả |
|---|---|
| `GET /api/health` | ✅ `200 {"status":"ok","database":"ok"}` |
| Trang chủ `/` | ✅ 200, `<title>NEA Stationery – …` |
| `GET /api/products?limit=3` | ✅ 200, `total: 50`, items trả về đủ |
| `GET /api/products/but-gel-net-manh-nea-pastel-0-5mm` | ✅ 200, 3 biến thể, 4 ảnh, 1 video, 4 sản phẩm liên quan |
| Các trang: `/san-pham`, `/khuyen-mai`, `/ban-chay`, `/moi`, `/gio-hang`, `/thanh-toan`, `/tra-cuu-don-hang`, `/gioi-thieu`, `/lien-he`, `/chinh-sach/chinh-sach-doi-tra`, `/dang-nhap`, `/dang-ky`, `/tim-kiem?q=so%20tay` | ✅ tất cả 200 |
| `robots.txt` | ✅ 200, `Disallow: /admin`, `/api/` … |
| `sitemap.xml` | ✅ 200, có URL `/san-pham/...` |
| `GET /admin` (chưa đăng nhập) | ✅ 307 → `/dang-nhap?callbackUrl=%2Fadmin` |
| `GET /api/admin/products` (chưa đăng nhập) | ✅ 401 |
| Webhook payOS chữ ký sai | ✅ 400 |
| Ảnh sản phẩm WebP `/uploads/products/...-thumb.webp` | ✅ 200, `image/webp`, 3.774 bytes |
| Dữ liệu DB | ✅ products=50, variants=120, images=170, videos=5, orders=10 (8 seed + 2 đơn E2E), users=5, coupons=5 |
| Backup / Restore | ✅ backup DB 68KB + media 5.3MB; dump khôi phục vào DB tạm thành công (50 sản phẩm, 10 đơn) |
| Docker build/run | ❌ **Chưa chạy thử** – Docker không có trên máy (xem mục 8) |

### 4.5 Lỗi phát hiện & đã sửa trong quá trình phát triển
- Prisma schema: quan hệ `Inventory.txns` thiếu opposite → bỏ quan hệ thừa, migrate lại thành công.
- Thiếu export `applyPaymentResult` từ `src/lib/payments` → import từ `payments/process`.
- Thiếu component `ui/textarea` → tạo re-export; lỗi type Decimal của tier trong `cart.ts` → ép Number; lỗi literal width trong `media.ts`; lỗi kiểu token trong `server-cart.ts`.
- Seed: `createMany` coupon kèm quan hệ danh mục không hợp lệ → chuyển sang `create`; slug "0.5mm" bị chuẩn hóa thành "0-5mm" → sửa slug đơn mẫu.
- E2E: aria-label menu mobile bị gõ nhầm ký tự tiếng Trung ("Mở菜单") → "Mở menu" + bổ sung link "Tra cứu đơn hàng" trong menu mobile; giỏ hàng hiển thị nút X cho cả mã không hợp lệ → chỉ hiện khi mã hợp lệ; test chờ sheet giỏ hàng cập nhật; locator combobox/duplicate text; test mobile scope trong dialog.
- Script backup/restore: `pg_dump`/`psql` không chấp nhận tham số `?schema=public` của Prisma → lược bỏ query string trước khi gọi; ghi file qua `.part` rồi `mv` tránh để lại file rỗng khi lỗi.
- File `api/health/route.ts` bị ký tự ẩn đầu file → ghi lại sạch.

## 5. Chức năng chưa hoàn thành / giới hạn đã biết

| Hạng mục | Trạng thái thực tế |
|---|---|
| Docker build & `docker compose up` | Viết đầy đủ nhưng **chưa chạy thử** vì máy chưa cài Docker. Cần kiểm tra ở lần deploy đầu tiên (đặc biệt: quyền ghi `public/uploads`, migrate trong entrypoint, kết nối DB). |
| payOS với API key thật/sandbox | Adapter + chữ ký + webhook đã viết và test bằng key giả lập; **chưa gọi payOS thật** vì chưa có `PAYOS_CLIENT_ID/API_KEY/CHECKSUM_KEY`. Chế độ mô phỏng (`PAYMENT_TEST_MODE`) đã hoạt động và được đánh dấu `isTest` (không tính doanh thu thật). |
| VNPay / MoMo / ZaloPay | Khung adapter tạo thanh toán + xác thực webhook đã viết; **chưa kiểm thử với sandbox thật** (chưa có key). |
| Email giao dịch (xác nhận đơn, quên mật khẩu) | Chưa tích hợp dịch vụ email (tránh dịch vụ trả phí bắt buộc). Ở dev, link đặt lại mật khẩu được hiển thị trên trang + ghi log máy chủ để admin gửi thủ công. Production cần nối SMTP/Resend nếu muốn tự động gửi mail. |
| Trang liên hệ | Form tạo nội dung và mở ứng dụng email (`mailto`) của khách – chưa lưu tin nhắn vào DB (chưa có bảng ContactMessage). |
| Lighthouse | **Chưa đo Lighthouse** trong môi trường này → chưa có điểm số thực tế để báo cáo (không tự tuyên bố đạt 90/95). Đã áp dụng các tối ưu: SSR/streaming, ảnh WebP nhiều kích thước + lazy + LQIP, video `preload=none`, font `display: swap`, select tối ưu, index DB, phân trang, lazy component admin. |
| S3-compatible storage | Adapter đã viết (`@aws-sdk/client-s3`), **chưa test với bucket thật**. Local storage đã test đầy đủ. |
| Shipping API (GHN/GHTK/Viettel Post) | Chỉ dùng Shipping Adapter thủ công theo khu vực/khối lượng/ngưỡng; API hãng vận chuyển chưa tích hợp (chỉ kiến trúc sẵn sàng). |
| Rate limiter | Lưu trong bộ nhớ tiến trình – phù hợp 1 instance; triển khai nhiều instance nên thay bằng Redis. |
| Quà tặng theo giá trị đơn (GIFT) | Lưu cấu hình chương trình & hiển thị; hệ thống **không tự thêm quà vào đơn** (nhân viên kèm quà khi đóng gói). |
| Công tắc `storeOpen` (mở/đóng cửa hàng) | Lưu trong cài đặt; chưa chặn đặt hàng ở storefront khi tắt. |
| Trang quản trị thương hiệu riêng | Có API `/api/admin/brands` và chọn thương hiệu trong form sản phẩm; chưa có trang CRUD riêng trong sidebar. |
| Xác thực 2 lớp, quản lý phiên thiết bị | Chưa có; đăng xuất thu hồi qua cookie phía client, đổi mật khẩu không thu hồi JWT các thiết bị khác. |
| Ảnh sản phẩm mẫu | Là placeholder hình học sinh bằng Sharp (không phải ảnh chụp sản phẩm thật). |

## 6. Tài khoản & cách chạy

```bash
# Đang chạy sẵn (dev): http://localhost:3000  (log: .dev-server.log, pid: .dev-server.pid)
# Khởi động lại toàn bộ từ đầu:
bash scripts/start-local.sh
# hoặc khi DB đã có dữ liệu:
npm run dev
```

- Cửa hàng: http://localhost:3000 · Quản trị: http://localhost:3000/admin · Health: http://localhost:3000/api/health
- Tài khoản mẫu (dev):
  - SUPER_ADMIN: `admin@nea.local` / `NeaAdmin@2026`
  - SALES_STAFF: `sales@nea.local` / `NeaSales@2026`
  - WAREHOUSE_STAFF: `warehouse@nea.local` / `NeaKho@2026`
  - ORDER_STAFF: `orders@nea.local` / `NeaDon@2026`
  - CUSTOMER: `khachhang@nea.local` / `NeaKhach@2026`
- Mã giảm giá mẫu: `NEA10`, `GIAM20K`, `FREESHIP`, `SOTAY15`, `COMBO50`.
- PostgreSQL local: cluster `./.pgdata`, cổng `5433`, user `postgres` (auth trust – **chỉ dùng local**), DB `nea_stationery`.

## 7. Đối chiếu tiêu chí nghiệm thu

| Tiêu chí | Kết quả |
|---|---|
| Website khởi động thành công | ✅ `npm run dev` chạy ổn định, `/api/health` ok |
| Frontend kết nối Backend thực tế | ✅ Toàn bộ trang gọi API/Prisma thật (không mock) |
| Database lưu trữ dữ liệu thực tế | ✅ PostgreSQL 18, dữ liệu tồn tại sau khi khởi động lại server (đã build + restart nhiều lần) |
| Trang quản trị hoạt động | ✅ Đăng nhập admin, Dashboard, sản phẩm, đơn, kho, khuyến mãi, cài đặt… (E2E xác nhận) |
| Có 50 sản phẩm mẫu | ✅ 50 sản phẩm / 120 biến thể / 170 ảnh / 5 video |
| Quản lý được biến thể, hình ảnh và video | ✅ Form sản phẩm + Media Manager (kéo-thả, đại diện, gán phân loại, video + poster) |
| Khách hàng đặt hàng COD thành công | ✅ Integration + E2E (đơn mới xuất hiện, tồn kho giữ chỗ/trừ đúng) |
| Thanh toán chuyển khoản hoạt động | ✅ Tạo VietQR, nội dung CK = mã đơn, upload minh chứng, admin xác nhận thủ công, hết hạn tự hủy |
| Thanh toán trực tuyến kiểm thử ở mức có thể | ✅ payOS: xác thực chữ ký + webhook + idempotent + số tiền + thất bại (test với key giả lập); chế độ mô phỏng `isTest` hoạt động. **Chưa gọi cổng thật do chưa có API key** |
| Đơn hàng xuất hiện trong Admin Dashboard | ✅ Danh sách + chi tiết + Dashboard thống kê |
| Tồn kho cập nhật chính xác | ✅ Giữ chỗ khi tạo đơn, trừ khi DELIVERED, hoàn khi hủy/trả; chống bán vượt tồn (test đồng thời) |
| Dữ liệu tồn tại sau khi khởi động lại | ✅ DB Postgres bền vững (`.pgdata`), media trên đĩa |
| Không còn lỗi nghiêm trọng đã biết | ✅ Typecheck 0 lỗi, build thành công, 53/53 Vitest + 13/13 E2E đạt; giới hạn còn lại ghi rõ ở mục 5 |
| Có hướng dẫn sử dụng và triển khai | ✅ README + 5 tài liệu trong `docs/` |
| Có báo cáo kiểm thử thực tế | ✅ Mục 4 (kết quả thực, không tuyên bố quá mức) |

## 8. Việc cần làm trước khi go-live (tóm tắt)

1. Kiểm tra Docker trên máy chủ có Docker: `docker compose build && docker compose up -d`, xem log migrate. Nếu lỗi, đối chiếu `docs/DEPLOYMENT.md` (hoặc chạy trực tiếp Node theo mục 5).
2. `npm run db:clear-sample` → cập nhật thông tin cửa hàng, banner, chính sách, phí ship, ngân hàng; đổi mật khẩu admin & khóa tài khoản demo.
3. Điền API key thanh toán thật (payOS ưu tiên), cấu hình webhook HTTPS, thử giao dịch sandbox rồi production; tắt `PAYMENT_TEST_MODE` (đã tắt sẵn trong compose).
4. Cấu hình HTTPS (Caddy/Nginx/Cloudflare), `NEXT_PUBLIC_SITE_URL` đúng domain, cron `/api/payments/expire` + backup hằng ngày.
5. Đo Lighthouse thực tế trên production và tối ưu thêm nếu cần (chưa có số liệu đo trong môi trường này).

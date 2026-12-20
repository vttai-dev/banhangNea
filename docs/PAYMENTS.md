# Tài liệu cấu hình thanh toán

Website hỗ trợ 4 nhóm phương thức, tất cả đi qua **Payment Adapter** (`src/lib/payments/`):

| Mã | Phương thức | Trạng thái | Xác nhận thanh toán |
|---|---|---|---|
| `COD` | Thanh toán khi nhận hàng | Hoạt động sẵn | Tự động `PAID` khi đơn chuyển `DELIVERED` (hoặc admin xác nhận đã thu COD) |
| `BANK_TRANSFER` | Chuyển khoản ngân hàng (VietQR) | Hoạt động sẵn | Admin đối chiếu minh chứng rồi xác nhận thủ công |
| `PAYOS` | Cổng payOS (QR ngân hàng, thẻ, ví) | Adapter đầy đủ (sandbox/production) | Webhook có xác thực chữ ký |
| `VNPAY`, `MOMO`, `ZALOPAY` | Cổng mở rộng | Khung adapter + xác thực chữ ký | Webhook |

> Triết lý bảo mật: **không đánh dấu đã thanh toán dựa vào URL chuyển hướng** (returnUrl) hay phản hồi từ trình duyệt. Chỉ webhook đã xác thực chữ ký, xác nhận thủ công của admin, hoặc chế độ mô phỏng thử nghiệm (có kiểm soát) mới cập nhật `PAID`.

---

## 1. COD – Thanh toán khi nhận hàng

- Luôn khả dụng nếu `payment.codEnabled = true` (Cài đặt → Thanh toán).
- Giới hạn giá trị đơn: `payment.codMaxAmount` (mặc định 2.000.000₫, `0` = không giới hạn).
- Tạo đơn: `status = PENDING_CONFIRMATION`, `paymentStatus = UNPAID`, `payment.status = UNPAID`, `codAmount = tổng đơn`. Tồn kho được **giữ chỗ** (`reserved`).
- Khi giao hàng thành công (`DELIVERED`): tồn kho chuyển từ giữ chỗ sang bán thật (`quantity -= qty`, `reserved -= qty`, ghi `InventoryTransaction SALE`), `payment → PAID`, `paidAmount = total`, `order.paymentStatus = PAID`, cộng `soldCount` và `customer.totalSpent`.
- Đối soát COD: Dashboard hiển thị **“COD chưa đối soát”** (đơn COD chưa `PAID` ở trạng thái từ `PENDING_CONFIRMATION` đến `COMPLETED`); link nhanh trong Dashboard → danh sách đơn lọc `paymentMethod=COD&paymentStatus=UNPAID`. Admin có thể xác nhận đã thu tiền thủ công tại trang chi tiết đơn (“Xác nhận đã thu COD”).
- Hủy đơn trước khi giao: nhả tồn kho (`RELEASE`); nếu đơn đã PAID thì chuyển `payment.status = REFUNDED`, trừ lại `totalSpent`.

---

## 2. Chuyển khoản ngân hàng (VietQR)

Cấu hình: **Admin → Cài đặt → Ngân hàng** (lưu trong DB `Setting key="bank"`):

- `bankCode`: mã ngân hàng theo VietQR (vd `MB`, `VCB`, `ACB`, `TCB`, `BIDV`, `VTB`, `ICB`…).
- `accountNumber`, `accountName`, `bankName`, `vietqrEnabled`.

Luồng:
1. Khách chọn “Chuyển khoản ngân hàng (VietQR)” → đơn `PENDING_PAYMENT`, `expiresAt = now + paymentExpiryMinutes` (mặc định 30 phút).
2. `Payment` lưu `transferContent = mã đơn hàng` (vd `NEA261220ABCDE`), `bankInfo` (JSON) và `qrData` = ảnh VietQR công khai:
   `https://img.vietqr.io/image/{bankCode}-{accountNumber}-compact2.png?amount=...&addInfo={orderCode}&accountName=...`
3. Trang đơn `/don-hang/[code]` hiển thị thông tin chuyển khoản + QR + nút copy. Khách gửi **ảnh minh chứng** qua `POST /api/orders/payment-proof` (kiểm tra magic bytes JPEG/PNG/WebP, tối đa 5MB, chuyển WebP, lưu `public/uploads/payments`, an toàn path).
4. Admin xem minh chứng tại **Admin → Đơn hàng → chi tiết đơn** rồi bấm **“Xác nhận đã nhận thanh toán”** (`POST /api/admin/orders/[id]/confirm-payment`):
   - `payment.status = PAID`, ghi `PaymentTransaction MANUAL_CONFIRM`, đơn `PENDING_PAYMENT → PENDING_CONFIRMATION`, đặt `paidAt`, cộng `totalSpent`.
   - Gọi lại lần nữa là idempotent (`alreadyPaid = true`).
5. Quá hạn: `expirePendingOrders()` (tự chạy khi tải trang đơn/tra cứu/admin, hoặc gọi `POST /api/payments/expire`) hủy đơn, nhả tồn kho, hoàn lượt mã giảm giá, `payment.status = EXPIRED`.

> ⚠️ Tên chủ tài khoản không dấu, viết hoa; kiểm tra kỹ `bankCode` trước khi go-live để QR hiển thị đúng ngân hàng. Thử quét QR bằng app ngân hàng thật với số tiền nhỏ trước khi mở bán.

---

## 3. payOS (ưu tiên tích hợp)

Tài liệu nhà cung cấp: https://payos.vn/docs — API dùng: `POST https://api-merchant.payos.vn/v2/payment-requests`.

### 3.1 Biến môi trường (chỉ trong `.env`, không nhập trên admin)

```env
PAYOS_CLIENT_ID="..."
PAYOS_API_KEY="..."
PAYOS_CHECKSUM_KEY="..."
PAYMENT_TEST_MODE="false"   # production luôn false
```

Bật phương thức: **Admin → Cài đặt → Thanh toán → payOS** (chỉ bật được khi đã cấu hình key, hoặc khi bật chế độ thử nghiệm ở dev).

### 3.2 Sandbox / Production

- payOS cung cấp bộ key test (sandbox) trong trang quản trị dành cho merchant – điền vào 3 biến trên. Cùng một mã nguồn chạy cho cả sandbox và production.
- Endpoint tạo thanh toán: `src/lib/payments/payos.ts` → `payosProvider.createPayment()`.
  1. Server tạo `Payment` trước (transaction với đơn hàng), `providerOrderId` = mã số duy nhất (payOS yêu cầu `orderCode` dạng số nguyên).
  2. Gọi payOS với body `{ orderCode, amount, description, returnUrl, cancelUrl, signature, items, buyerName, buyerPhone, buyerEmail }`.
  3. `signature` = `HMAC_SHA256(PAYOS_CHECKSUM_KEY, "amount=..&cancelUrl=..&description=..&orderCode=..&returnUrl=..")`.
  4. Lưu `checkoutUrl`, `qrData` (qrCode), `paymentLinkId` vào `Payment`; khách được chuyển tới `checkoutUrl`.
- **Return URL**: `https://{domain}/don-hang/{orderCode}` – chỉ để hiển thị trạng thái, **không** dùng để đánh dấu đã thanh toán.

### 3.3 Webhook

Cấu hình trên trang quản trị payOS (Webhook URL):

```
https://{domain}/api/payments/webhook/payos
```

Xử lý tại `src/app/api/payments/webhook/[provider]/route.ts` → `verifyAndApplyWebhook()` → `applyPaymentResult()`:

1. **Xác thực chữ ký**: `signature = HMAC_SHA256(PAYOS_CHECKSUM_KEY, buildDataString(data))`, trong đó `buildDataString` sắp xếp key theo alphabet (bỏ qua `null/undefined`), nối `key=value&...`. So sánh bằng `crypto.timingSafeEqual`. Sai chữ ký → HTTP 400, không cập nhật gì.
2. **Đối chiếu**: tìm `Payment` theo `providerOrderId` (hoặc mã đơn); yêu cầu `payment.method === "PAYOS"`; `Math.round(amount)` phải **bằng đúng** `payment.amount` (trừ giao dịch test).
3. **Idempotent / chống trùng lặp**: `PaymentTransaction.providerTxnId` có unique index (dùng `data.reference`, fallback `paymentLinkId`). Webhook gửi lại → `duplicated = true`, trả HTTP 200 `{success:true}`, không cộng tiền lần 2; nếu `payment.status` đã `PAID` cũng trả 200.
4. **Thành công** (`data.code === "00"` và `success !== false`): trong 1 transaction Prisma: ghi `PaymentTransaction WEBHOOK` + `payment → PAID` + `order.paymentStatus = PAID`, `paidAt`, `PENDING_PAYMENT → PENDING_CONFIRMATION` + `OrderStatusHistory` + cộng `customer.totalSpent`.
5. **Thất bại** (chữ ký hợp lệ, `code != "00"`): ghi giao dịch `FAILED`, `payment.status = FAILED`, đơn vẫn `PENDING_PAYMENT` (khách có thể thử lại; nếu quá hạn sẽ bị hủy & hoàn kho).
6. Đơn đã `CANCELLED/RETURNED/REFUNDED` → từ chối ghi nhận thanh toán (HTTP 400).

Trả về cho payOS khi hợp lệ: `HTTP 200 { "success": true, "code": "00", ... }` để payOS không gửi lại.

### 3.4 Chế độ thử nghiệm (chỉ môi trường phát triển)

Khi **chưa có API key** payOS và đặt `PAYMENT_TEST_MODE="true"` (và `NODE_ENV != production`):

- Bật payOS trong Cài đặt → checkout hiển thị phương thức “payOS – CHẾ ĐỘ THỬ NGHIỆM”.
- `createPayment()` trả về `checkoutUrl = /thanh-toan-mo-phong/{orderCode}` và đánh dấu `payment.isTest = true`.
- Trang mô phỏng có 2 nút gọi `POST /api/payments/mock/complete` (`outcome: success|failure`); endpoint này **từ chối (403)** nếu `PAYMENT_TEST_MODE` không bật hoặc giao dịch không phải `isTest`.
- Giao dịch `isTest = true` **không được tính vào doanh thu, lợi nhuận, số đơn đã thanh toán** trên Dashboard; hiển thị nhãn cảnh báo ở trang đơn và admin.
- Tuyệt đối không bật `PAYMENT_TEST_MODE` ở production; nếu bật nhầm cũng bị vô hiệu khi `NODE_ENV=production`.

---

## 4. VNPay / MoMo / ZaloPay (khung adapter)

Đã có adapter tạo thanh toán + xác thực webhook (chữ ký HMAC) trong `src/lib/payments/others.ts`, đọc cấu hình từ `.env`:

- **VNPay**: `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL` (mặc định sandbox). Ký `HMAC-SHA512` trên tham số sắp xếp; webhook/IPN nhận cả GET/POST tại `/api/payments/webhook/vnpay`.
- **MoMo**: `MOMO_PARTNER_CODE`, `MOMO_ACCESS_KEY`, `MOMO_SECRET_KEY`, `MOMO_ENDPOINT` (mặc định test). Tạo `captureWallet` + xác thực `signature` IPN.
- **ZaloPay**: `ZALOPAY_APP_ID`, `ZALOPAY_KEY1`, `ZALOPAY_KEY2`, `ZALOPAY_ENDPOINT` (mặc định sandbox). Tạo `app_trans_id` dạng `yymmdd_{orderCode}`; callbacks xác thực `mac` bằng `key2`.

Khi chưa cấu hình key: trả lỗi rõ ràng “chưa được cấu hình”, trừ khi bật chế độ thử nghiệm ở dev. Muốn dùng thật: điền key sandbox của nhà cung cấp, bật phương thức trong Cài đặt, cấu hình IPN/Webhook trỏ về `/api/payments/webhook/{vnpay|momo|zalopay}` (một số cổng yêu cầu HTTPS public).

---

## 5. Hết hạn thanh toán & cron

- Mỗi đơn thanh toán trực tuyến/ chuyển khoản có `expiresAt = now + paymentExpiryMinutes` (Cài đặt → Thanh toán, mặc định 30 phút).
- Hàm `expirePendingOrders()` hủy đơn quá hạn: hủy đơn `CANCELLED`, `cancelReason = "Hết hạn thanh toán"`, `paymentStatus = EXPIRED`, `payment.status = EXPIRED`, nhả tồn kho + hoàn mã giảm giá, ghi lịch sử.
- Được gọi tự động khi: tải danh sách đơn/tra cứu đơn (người dùng), Dashboard admin; và có thể gọi định kỳ:
  ```bash
  # cron mỗi 5 phút (crontab -e)
  */5 * * * * curl -s -X POST -H "x-cron-secret: $CRON_SECRET" https://your-domain.com/api/payments/expire >/dev/null
  ```
  Hoặc bấm nút **“Chạy hủy đơn quá hạn ngay”** trong Admin → Cài đặt → Thanh toán.

---

## 6. Kiểm thử thanh toán

- **Unit**: `tests/unit/payments-signature.test.ts` – chữ ký tạo link & webhook payOS, sửa payload/sai key bị từ chối, ký VNPay.
- **Integration**: `tests/integration/payments.test.ts` – webhook hợp lệ cập nhật PAID, webhook trùng lặp không cộng tiền, sai chữ ký, sai số tiền, giao dịch thất bại rồi thử lại thành công, đơn đã hủy.
- **E2E**: `tests/e2e/storefront.spec.ts` – đặt hàng COD & tra cứu; `auth-admin.spec.ts` – webhook sai chữ ký bị từ chối.
- **Thủ công (dev, test mode)**: bật `PAYMENT_TEST_MODE=true`, bật payOS trong Cài đặt → đặt đơn thanh toán payOS → mở trang mô phỏng → chọn thành công/thất bại → kiểm tra trạng thái đơn và việc **không** tính doanh thu thật trên Dashboard.

---

## 7. Checklist trước khi nhận tiền thật

- [ ] `PAYMENT_TEST_MODE=false`, `NODE_ENV=production`.
- [ ] Điền key payOS production (hoặc sandbox để nghiệm thu trước) bằng biến môi trường, khởi động lại app.
- [ ] Webhook URL trên payOS trỏ đúng `https://{domain}/api/payments/webhook/payos`, thử bấm “Gửi test” của payOS.
- [ ] Thông tin ngân hàng VietQR đúng; thử chuyển khoản 1.000₫ với nội dung mã đơn rồi xác nhận thủ công.
- [ ] Thử 1 đơn COD thật (giao nội bộ) và kiểm tra tồn kho, soldCount, doanh thu, COD chưa đối soát.
- [ ] Cron `/api/payments/expire` hoạt động; đặt `CRON_SECRET` dài & ngẫu nhiên.
- [ ] Không có key/secret nào xuất hiện trong log, AuditLog hay mã nguồn Git.

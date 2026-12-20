# Hướng dẫn sử dụng trang quản trị NEA Stationery

Đăng nhập tại `/dang-nhap` bằng tài khoản nhân viên → vào `/admin` (hoặc bấm “Trang quản trị” trong menu tài khoản). Khách không phải nhân viên sẽ bị chuyển về trang chủ; chưa đăng nhập sẽ được đưa tới trang đăng nhập.

## 1. Vai trò & quyền

| Vai trò | Quyền chính |
|---|---|
| **Quản trị viên tối cao (SUPER_ADMIN)** | Toàn bộ: Dashboard, sản phẩm, danh mục, kho, đơn hàng, khách hàng, khuyến mãi, giao diện, media, cài đặt, nhân viên, nhật ký, **xem giá nhập & lợi nhuận** |
| **Nhân viên bán hàng (SALES_STAFF)** | Sản phẩm, danh mục, đơn hàng (xem), khách hàng (xem + ghi chú), khuyến mãi, media, giao diện; không xem giá nhập, không vào cài đặt hệ thống |
| **Nhân viên kho (WAREHOUSE_STAFF)** | Xem sản phẩm/đơn, nhập xuất kho, kiểm kê, xem giá nhập |
| **Nhân viên xử lý đơn (ORDER_STAFF)** | Xem & xử lý đơn hàng, xác nhận thanh toán, xem khách hàng & tồn kho; không xem giá nhập, không sửa sản phẩm |
| **Khách hàng (CUSTOMER)** | Chỉ mua sắm ở cửa hàng |

Menu bên trái tự ẩn mục không có quyền; API quản trị kiểm tra lại quyền ở server (không chỉ ẩn nút).

---

## 2. Dashboard (`/admin`)

- Chọn kỳ: Hôm nay / 7 ngày / Tháng này / Năm nay.
- **Doanh thu** chỉ tính đơn đã thanh toán (`paymentStatus = PAID`), loại đơn hủy/hoàn và **loại giao dịch thử nghiệm** (`isTest`).
- **Lợi nhuận dự kiến** = Σ(giá bán − giá nhập) × số lượng trên đơn đã thanh toán trong kỳ (chưa trừ phí vận hành); người không có quyền xem giá nhập sẽ thấy “Không có quyền xem”.
- Thẻ đơn hàng bấm được: Tổng đơn, Chờ xác nhận/thanh toán, Đã giao/hoàn thành, Đã hủy (mở danh sách đã lọc).
- Biểu đồ doanh thu theo ngày/tháng; biểu đồ tròn phương thức thanh toán; khung **COD chưa đối soát** (số đơn & số tiền thu hộ chưa thu) kèm link lọc nhanh.
- Danh sách **sản phẩm bán chạy** (theo `soldCount`) và **SKU sắp hết hàng** (khả dụng ≤ ngưỡng cảnh báo) – bấm để mở sản phẩm/kho.

---

## 3. Sản phẩm (`/admin/san-pham`)

- Tìm theo tên/SKU, lọc trạng thái & danh mục, phân trang.
- **Thêm sản phẩm** (`/admin/san-pham/new`) / **Sửa** (`/admin/san-pham/[id]`):
  - Thông tin cơ bản: tên, slug (tự sinh, sửa được), SKU, danh mục, thương hiệu, mô tả ngắn, mô tả chi tiết (HTML cơ bản), thẻ tìm kiếm.
  - Giá: giá bán, giá gốc (gạch ngang), giá khuyến mãi (chỉ lưu khi < giá bán), giá nhập (chỉ hiện với người có quyền; người không có quyền sẽ không ghi đè giá nhập cũ).
  - Khối lượng & kích thước đóng gói (g, cm) – dùng tính phí ship.
  - **Biến thể**: mỗi dòng có SKU riêng (bắt buộc), tên phân loại, màu sắc, kích thước, mẫu mã, giá/giá gốc/giá KM, tồn kho, bật/tắt “Đang bán”. Thêm/xóa biến thể (tối đa 50 trong form; khuyến nghị ≤ 10/sản phẩm). Không xóa được biến thể đang có đơn chưa hoàn tất.
  - **Media Manager**: upload nhiều ảnh cùng lúc (JPEG/PNG/WebP → tự chuyển WebP nhiều kích thước < 2MB); kéo-thả sắp xếp; ngôi sao chọn ảnh đại diện; gán ảnh riêng cho từng phân loại; upload 1 video MP4/WebM (≤ 30MB, tự tạo poster).
  - **Sản phẩm liên quan**: tìm & gắn thủ công (nếu để trống sẽ tự gợi ý cùng danh mục).
  - **SEO**: Meta Title, Meta Description (fallback tên/mô tả).
  - **Trạng thái**: Đang kinh doanh / Bản nháp / Hẹn giờ đăng (chọn thời gian – tự chuyển sang kinh doanh khi đến giờ) / Hết hàng / Ngừng kinh doanh. Sản phẩm nổi bật bật/tắt bằng công tắc.
- **Nhân bản**: tạo bản sao ở trạng thái nháp (kèm biến thể, ảnh, video).
- **Xóa**: chặn nếu sản phẩm đang có đơn chưa hoàn tất – hãy chuyển sang “Ngừng kinh doanh”.
- **Chỉnh giá / tồn kho hàng loạt**: tick nhiều sản phẩm → “Chỉnh giá / tồn kho hàng loạt” → chọn hành động (tăng/giảm % giá, đặt giá cố định, cộng/trừ tồn, đặt tồn cố định). Không cho tồn thấp hơn số đang giữ cho đơn.
- **Import CSV**: file UTF-8, dòng tiêu đề: `name,sku,category_slug,price,original_price,sale_price,cost_price,stock,status,short_description,description,weight_gram` (bắt buộc: name, sku, category_slug, price). Kết quả báo số dòng thành công & lỗi từng dòng.
- **Export CSV**: tải toàn bộ sản phẩm (mở bằng Excel, có BOM tiếng Việt).

---

## 4. Danh mục (`/admin/danh-muc`)

Thêm/sửa danh mục: tên, slug, danh mục cha (hỗ trợ 2 cấp), thứ tự, mô tả, ảnh đại diện (URL – upload ở Thư viện Media rồi copy), SEO, “Nổi bật” (hiện trên trang chủ), “Đang hiển thị”. Ẩn/hiện nhanh; xóa bị chặn nếu còn sản phẩm hoặc danh mục con.

---

## 5. Kho hàng (`/admin/kho`)

- **Tab Tồn kho theo SKU**: tìm SKU/tên, bật lọc “Chỉ SKU sắp hết / hết hàng”. Cột: tồn thực, đang giữ cho đơn, khả dụng = tồn thực − đang giữ. Nút **Nhập / xuất / kiểm kê**:
  - **Nhập kho**: cộng thêm tồn.
  - **Xuất kho**: trừ tồn (không được thấp hơn số đang giữ).
  - **Điều chỉnh ±**: cộng/trừ theo số dương/âm.
  - **Kiểm kê**: đặt tồn thực = số đếm được.
  Mọi thao tác đều ghi `InventoryTransaction` kèm ghi chú & người thực hiện.
- **Tab Lịch sử kho**: toàn bộ giao dịch: Nhập, Xuất, Giữ chỗ đơn (RESERVE), Hoàn giữ chỗ (RELEASE), Xuất bán (SALE khi giao thành công), Nhập hoàn (RETURN), Điều chỉnh, Kiểm kê – kèm trước → sau, người thực hiện, mã đơn.
- **Quy tắc nghiệp vụ**: tạo đơn → giữ chỗ; giao thành công (`DELIVERED`) → trừ tồn thực & ghi SALE; hủy trước khi giao → nhả giữ chỗ; hoàn hàng sau giao → nhập lại kho. Cập nhật kho dùng câu lệnh SQL có điều kiện nên nhiều khách mua cùng SKU không thể bán vượt tồn.

---

## 6. Đơn hàng (`/admin/don-hang`)

- Bộ lọc: từ khóa (mã đơn, tên khách, SĐT, email), trạng thái đơn, trạng thái thanh toán, phương thức thanh toán, khoảng ngày tạo. Nút **Export CSV (Excel)** xuất theo bộ lọc hiện tại.
- Các trạng thái: `PENDING_PAYMENT` (Chờ thanh toán) → `PENDING_CONFIRMATION` (Chờ xác nhận) → `CONFIRMED` → `PACKING` → `SHIPPING` → `DELIVERED` → `COMPLETED`; nhánh `CANCELLED`, `RETURNED`, `REFUNDED`.
- **Chi tiết đơn** (`/admin/don-hang/[id]`):
  - Sản phẩm (kèm giá nhập nếu có trong dữ liệu), tóm tắt tiền, lợi nhuận gộp ước tính, thông tin người nhận, ghi chú khách, thông tin khách hàng (số đơn, tổng chi tiêu).
  - **Thanh toán**: phương thức, trạng thái, số tiền, đã thu, nội dung CK, link/minh chứng, lịch sử giao dịch. Nút **“Xác nhận đã nhận thanh toán”** hoặc **“Xác nhận đã thu COD”** (idempotent; đơn `PENDING_PAYMENT` tự chuyển `PENDING_CONFIRMATION`).
  - **Cập nhật trạng thái**: chỉ cho phép các bước hợp lệ tiếp theo; khi chuyển `SHIPPING` nhập đơn vị vận chuyển + mã vận đơn; khi `CANCELLED` nhập lý do; `DELIVERED` sẽ hỏi xác nhận vì hệ thống trừ tồn kho thực, ghi nhận PAID cho COD, cộng doanh số & tổng chi tiêu; `RETURNED` hoàn kho & chuyển thanh toán sang hoàn tiền; `REFUNDED` xác nhận hoàn tiền.
  - **Vận chuyển**: cập nhật mã vận đơn/đơn vị vận chuyển riêng.
  - **Ghi chú nội bộ**: chỉ nhân viên thấy.
  - **In phiếu đóng gói** / **In phiếu giao hàng** (mở tab mới, tự định dạng A5, có nút In).
  - **Lịch sử trạng thái** đầy đủ (người thực hiện, thời gian, ghi chú).
- Đơn chờ thanh toán quá hạn tự hủy khi tải trang admin/khách; cũng có thể chạy thủ công ở Cài đặt → Thanh toán.

---

## 7. Khách hàng (`/admin/khach-hang`)

Danh sách theo tổng chi tiêu: tên, SĐT, email, số đơn, tổng chi tiêu, ngày tham gia. Tìm theo tên/SĐT/email. **Xem lịch sử** mở hộp thoại: thông tin, đơn hàng gần đây (bấm mã mở đơn), địa chỉ đã lưu, và **ghi chú chăm sóc khách hàng**. Tổng chi tiêu được cộng khi đơn được xác nhận thanh toán (trừ khi hoàn/hủy đơn đã trả tiền).

---

## 8. Khuyến mãi (`/admin/khuyen-mai`)

- **Mã giảm giá**: loại Giảm % (có giảm tối đa), Giảm tiền, Miễn phí vận chuyển; giá trị đơn tối thiểu; tổng lượt dùng; giới hạn mỗi khách (đếm theo tài khoản/SĐT); thời gian bắt đầu–kết thúc; phạm vi Toàn cửa hàng / Sản phẩm / Danh mục; bật–khóa. Không xóa được mã đã dùng trong đơn – hãy “Khóa”.
- **Khuyến mãi / bộ sưu tập**: loại Sản phẩm, Danh mục, Combo, Mua nhiều giảm, Quà tặng (chọn sản phẩm quà, giá trị đơn tối thiểu). Chương trình “Nổi bật” ưu tiên hiển thị ở trang chủ mục “Bộ sưu tập & chương trình”. Có thể đính kèm các bậc mua nhiều riêng của chương trình.
- **Mua nhiều giảm giá (tier toàn cửa hàng)**: thêm bậc “Từ … đến … món giảm …%”, bật/tắt/xóa. Mặc định: 2–3 món 3%, 4–9 món 5%, từ 10 món 10%. Giảm giá tự động tính trên tổng số lượng trong giỏ, trước khi áp mã giảm giá.

> Lưu ý: quà tặng theo giá trị đơn là thông tin để cửa hàng kèm quà khi đóng gói (hệ thống chưa tự thêm quà vào đơn).

---

## 9. Thư viện Media (`/admin/media`)

- Tab Hình ảnh / Video; upload nhiều ảnh hoặc 1 video; xem danh sách tệp, dung lượng, thư mục; **Copy URL** để dán vào ô ảnh banner/danh mục/khuyến mãi; xóa tệp (bị chặn nếu đang được dùng).
- Ảnh sản phẩm nên upload trực tiếp trong form sản phẩm để gắn phân loại & đủ kích thước responsive.
- Khi `STORAGE_DRIVER=s3`, danh sách tệp không hiển thị (quản lý trên bucket) nhưng upload & URL vẫn hoạt động.

---

## 10. Đánh giá (`/admin/danh-gia`)

Lọc Chờ duyệt / Đã duyệt / Đang ẩn / Tất cả. **Duyệt** (hiển thị ở trang sản phẩm và tự tính lại điểm trung bình + số lượng đánh giá), **Ẩn**, **Trả lời** (phản hồi của cửa hàng hiển thị dưới đánh giá).

---

## 11. Giao diện & nội dung (`/admin/giao-dien`)

- **Thương hiệu & giao diện**: tên, tagline, logo & favicon (upload trực tiếp hoặc dán URL), màu chính/màu nhấn (lưu cấu hình thương hiệu; bộ màu giao diện Morandi cố định để đảm bảo tương phản), thông báo khuyến mãi trên thanh đầu trang, hotline, email, địa chỉ, giờ làm việc, Facebook/TikTok/Shopee/Zalo, footer, nội dung trang Giới thiệu, chọn **danh mục nổi bật** & **sản phẩm nổi bật** cho trang chủ.
- **Banner**: thêm/sửa/ẩn/xóa banner (tiêu đề, mô tả, ảnh tự upload, liên kết, vị trí, thứ tự). Banner vị trí “Hero trang chủ” hiển thị dạng carousel đầu trang.
- **Nội dung chính sách**: sửa tiêu đề & nội dung HTML cho 4 trang: Bảo mật, Đổi trả, Vận chuyển, Thanh toán.
- Lưu ý: cấu hình giao diện cần quyền `settings.manage` (thường là Super Admin) để bấm Lưu.

---

## 12. Cài đặt hệ thống (`/admin/cai-dat`) – Super Admin

- **Vận chuyển**: phí mặc định, bật/tắt & ngưỡng miễn phí ship, khối lượng cơ bản, phụ phí mỗi 500g vượt mức, thời gian giao dự kiến, danh sách khu vực (tên + từ khóa tỉnh/thành + phí). Công thức: phí khu vực + phụ phí khối lượng; miễn phí nếu giá trị đơn (sau giảm mua nhiều) đạt ngưỡng.
- **Thanh toán**: bật/tắt COD, Chuyển khoản, payOS, VNPay, MoMo, ZaloPay (hiển thị trạng thái đã cấu hình API key / chưa có key), hạn mức COD tối đa, thời gian hết hạn thanh toán (phút), nút **“Chạy hủy đơn quá hạn ngay”**. API key chỉ khai báo trong `.env` – không nhập trên giao diện, không lưu DB.
- **Ngân hàng**: mã ngân hàng VietQR, tên hiển thị, số tài khoản, chủ tài khoản, bật hiển thị VietQR, xem trước mã QR.
- **Hệ thống**: ngưỡng cảnh báo sắp hết hàng mặc định, dung lượng ảnh thành phẩm tối đa (MB), dung lượng video tối đa (MB), số sản phẩm mỗi trang, trạng thái mở bán cửa hàng.

---

## 13. Nhân viên & phân quyền (`/admin/nhan-vien`) – Super Admin

Danh sách nhân viên: đổi vai trò ngay trên bảng, **Khóa / Mở khóa**, **đặt lại mật khẩu**, **thêm nhân viên** (mật khẩu ban đầu ≥ 8 ký tự, có chữ & số). Hệ thống không cho tự khóa/tự hạ quyền tài khoản đang đăng nhập và luôn giữ ít nhất 1 SUPER_ADMIN đang hoạt động. Không xóa cứng tài khoản để bảo toàn lịch sử.

> Mẹo: cấp quyền tối thiểu theo công việc. Nhân viên kho không cần quyền sửa sản phẩm; nhân viên xử lý đơn không cần quyền xem giá nhập.

---

## 14. Nhật ký hoạt động (`/admin/nhat-ky`) – Super Admin

Ghi lại các thao tác quản trị quan trọng: tạo/sửa/xóa/nhân bản/import sản phẩm, bulk update, danh mục, kho (nhập/xuất/kiểm kê), cập nhật đơn hàng, xác nhận thanh toán, khách hàng (ghi chú), mã giảm giá, khuyến mãi, tier, banner, cài đặt, nhân viên, media, duyệt đánh giá. Lọc theo đối tượng, phân trang, xem IP & chi tiết (thông tin bí mật được thay bằng `[REDACTED]`).

---

## 15. Dữ liệu mẫu & trước khi kinh doanh

- Mọi sản phẩm/đơn/khuyến mãi/banner/đánh giá mẫu có cờ `isSample = true`. Chạy `npm run db:clear-sample` để xóa sạch (script cũng xóa file ảnh/video mẫu và tài khoản khách mẫu; giữ nguyên nhân viên, phân quyền, cài đặt).
- Sau khi xóa mẫu: cập nhật Cài đặt (ngân hàng, phí ship, thanh toán), Giao diện (banner, logo, liên hệ, chính sách), tạo danh mục & sản phẩm thật. Xem checklist đầy đủ trong `docs/DEPLOYMENT.md` mục 9.

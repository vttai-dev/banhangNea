# Tài liệu cấu hình lưu trữ (Media Storage)

Website **không lưu ảnh/video dạng Base64 trong Database**. Mọi tệp nằm trên Storage Adapter (`src/lib/storage.ts`), DB chỉ lưu URL, kích thước, thông tin ảnh.

| Môi trường | `STORAGE_DRIVER` | Nơi lưu | URL công khai |
|---|---|---|---|
| Development | `local` | `public/uploads/...` (đổi bằng `UPLOAD_DIR`) | `/uploads/...` |
| Production | `s3` | S3-compatible Object Storage (AWS S3, Cloudflare R2, MinIO, Backblaze B2…) | `S3_PUBLIC_URL/{bucket}/...` |

---

## 1. Cấu trúc thư mục local

```
public/uploads/
  products/   ảnh sản phẩm: <uuid>-thumb.webp (400px), -sm (640px), -md (1000px), -lg (1600px)
  banners/    ảnh banner trang chủ / logo / favicon upload từ admin
  videos/     video MP4/WebM: <uuid>.mp4 + <uuid>-poster.webp (ảnh poster từ FFmpeg)
  payments/   ảnh minh chứng chuyển khoản của khách (WebP, tối đa 1400px)
  misc/       ảnh upload chung ở Thư viện Media
```

- Thư mục `public/uploads/*` bị `.gitignore` (chỉ giữ `.gitkeep`) – không đưa media lên Git.
- Khi deploy, `public/uploads` phải được **mount volume** (Docker Compose đã cấu hình `nea_uploads:/app/public/uploads`) để dữ liệu không mất khi thay container.
- Nếu `UPLOAD_DIR` trỏ ngoài `public/` (vd volume `/data/uploads`), cần cấu hình web server/reverse proxy phục vụ thư mục đó tại đường dẫn `/uploads/`.

---

## 2. Pipeline hình ảnh (Sharp)

Mã nguồn: `src/lib/media.ts` → `processAndSaveImage()`.

1. **Kiểm tra đầu vào**: magic bytes (JPEG `FF D8 FF`, PNG signature, WebP `RIFF....WEBP`), kích thước tối đa 12000px cạnh dài, ảnh gốc tối đa 20MB.
2. **Xử lý**: tự xoay theo EXIF → resize giữ tỉ lệ (`fit: inside`, không phóng to) → **WebP** chất lượng 82 (`effort: 4`) cho 4 kích thước:
   - `thumb` 400px (lưới/giỏ hàng), `sm` 640px (card), `md` 1000px, `lg` 1600px.
   - Ảnh chính (`url`) = `md` nếu ảnh gốc ≤ 1000px, ngược lại `lg`.
3. **Giới hạn dung lượng thành phẩm** (mặc định **< 2MB**, đổi ở Admin → Cài đặt → Hệ thống `maxImageMb`): nếu vượt, tự giảm chất lượng về tối thiểu 40, rồi giảm kích thước 15% mỗi bước tới khi đạt; không đạt thì báo lỗi.
4. **LQIP**: ảnh 20px blur nhỏ (~vài trăm byte) lưu ở cột `lqip` (data URI) làm placeholder khi lazy load – vẫn là chuỗi rất nhỏ, không phải ảnh gốc Base64.
5. Lưu 4 file qua Storage Adapter; trả về `{ url, thumbUrl, smUrl, mdUrl, lgUrl, width, height, sizeBytes, lqip }`.

Hiển thị phía khách: dùng `<img loading="lazy" srcSet=... sizes=...>` (chọn đúng kích thước theo viewport), ảnh đầu tiên ở trang chủ/chi tiết `eager` để tối ưu LCP. Ảnh chi tiết có zoom (tải `lg` khi phóng to).

---

## 3. Pipeline video (FFmpeg)

Mã nguồn: `src/lib/media.ts` → `processAndSaveVideo()`.

- Chấp nhận **MP4 / WebM**, kiểm tra magic bytes (`ftyp` / EBML `1A 45 DF A3`).
- Giới hạn dung lượng mặc định **30MB** (`maxVideoMb` trong Admin → Cài đặt), kiểm tra ở cả client (hiển thị) và server.
- Lưu nguyên bản video (không re-encode để tiết kiệm CPU), đổi tên `<uuid>.<ext>`.
- Tạo **poster WebP 640px** bằng FFmpeg (`-ss 0.5 -frames:v 1 -vcodec webp`), nếu FFmpeg không có/lỗi thì bỏ qua poster (video vẫn dùng được).
- Hiển thị: `<video controls preload="none" poster=...>` – **không tự động tải** video khi mở trang; chỉ tải khi khách bấm play. Mỗi sản phẩm hỗ trợ 1 video giới thiệu (Media Manager giới hạn 1 video/sản phẩm).

Cài FFmpeg: macOS `brew install ffmpeg`; Debian/Ubuntu `apt-get install -y ffmpeg`. Trong Docker hiện **không** cài FFmpeg (ảnh hưởng dung lượng image) – nếu cần tạo poster trong container, thêm `RUN apk add --no-cache ffmpeg` vào Dockerfile.

---

## 4. Kiểm tra & bảo mật upload

- Chỉ người có quyền `media.manage` mới gọi được `/api/admin/media/upload`.
- Kiểm tra MIME khai báo **và** magic bytes; tên tệp do server sinh (UUID) → không path traversal, không ghi đè tệp cũ.
- Ảnh được decode/re-encode qua Sharp → loại bỏ payload ẩn trong metadata/đuôi tệp.
- Xóa tệp (`DELETE /api/admin/media?url=...`): chỉ chấp nhận URL thuộc media hệ thống quản lý; **chặn xóa** nếu tệp đang được dùng làm ảnh sản phẩm/banner/minh chứng.
- Tiêu đề/alt ảnh được escape khi render; nội dung HTML mô tả sản phẩm & chính sách được lọc thẻ nguy hiểm trước khi render.

---

## 5. Cấu hình S3-compatible (production)

```env
STORAGE_DRIVER="s3"
S3_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"   # hoặc https://s3.amazonaws.com, http://minio:9000
S3_REGION="auto"
S3_BUCKET="nea-media"
S3_ACCESS_KEY_ID="..."
S3_SECRET_ACCESS_KEY="..."
S3_PUBLIC_URL="https://media.your-domain.com"   # domain/cdn trỏ tới bucket (bật public read hoặc dùng CDN)
```

- Adapter dùng `@aws-sdk/client-s3` (`PutObjectCommand`, `DeleteObjectCommand`), `forcePathStyle: true` khi có `S3_ENDPOINT` (tương thích MinIO/R2), `Cache-Control: immutable` cho tệp bất biến (tên UUID).
- Bucket cần **đọc công khai** (hoặc qua CDN) cho tiền tố tệp; **không** cấp quyền ghi công khai – chỉ app dùng key có quyền `PutObject/DeleteObject` trên bucket.
- Ảnh lưu trên S3 dùng URL tuyệt đối nên `next.config.ts` không cần khai báo `remotePatterns` (ảnh render bằng thẻ `<img>` thường, không phụ thuộc next/image).
- Khi dùng S3, trang **Admin → Thư viện Media** chỉ hướng dẫn URL (không liệt kê tệp trên bucket); vẫn upload được ảnh/video mới và copy URL trong form sản phẩm.
- Sao lưu: dùng `rclone sync` / `aws s3 sync` bucket về nơi khác theo lịch; `scripts/backup.sh` có nhắc nhở.

### Ví dụ MinIO trong mạng nội bộ

```yaml
minio:
  image: minio/minio
  command: server /data --console-address ":9001"
  environment:
    MINIO_ROOT_USER: nea
    MINIO_ROOT_PASSWORD: change-me
  volumes: [ "minio_data:/data" ]
```
Tạo bucket `nea-media`, đặt policy đọc công khai cho `products/* banners/* videos/*`, rồi điền env với `S3_ENDPOINT=http://minio:9000`, `S3_PUBLIC_URL=https://media.your-domain.com`.

---

## 6. Sao lưu & khôi phục media

- Local: `npm run backup` đóng gói `public/uploads` thành `backups/nea-media-<timestamp>.tar.gz`.
- Khôi phục: `npm run restore -- backups/nea-db-XXX.sql.gz backups/nea-media-XXX.tar.gz` (thay `public/uploads`, giữ bản cũ ở `public/uploads.old`).
- Docker volume: backup bằng container tạm:
  ```bash
  docker run --rm -v nea_uploads:/data -v "$PWD/backups":/backup alpine \
    tar -czf /backup/nea-media-$(date +%Y%m%d-%H%M%S).tar.gz -C /data .
  ```
- S3: bật versioning bucket hoặc `rclone sync` định kỳ.

---

## 7. Giới hạn cấu hình

| Thiết lập | Mặc định | Nơi đổi |
|---|---|---|
| Dung lượng ảnh thành phẩm | 2 MB | Admin → Cài đặt → Hệ thống (`maxImageMb`) |
| Ảnh gốc trước tối ưu | 20 MB | `src/app/api/admin/media/upload/route.ts` |
| Số ảnh/lần upload | 20 ảnh | cùng file |
| Video tối đa | 30 MB | Admin → Cài đặt → Hệ thống (`maxVideoMb`) – đồng bộ với `MAX_UPLOAD_VIDEO_MB` |
| Số ảnh/sản phẩm (Media Manager) | 12 (yêu cầu tối thiểu ~10) | `maxImages` trong form sản phẩm |
| Ảnh minh chứng chuyển khoản | 5 MB | `src/app/api/orders/payment-proof/route.ts` |

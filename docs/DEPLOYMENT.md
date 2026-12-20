# Hướng dẫn triển khai Production

Website hỗ trợ 2 môi trường: **Development** (máy cá nhân, Postgres local + Local Media Storage) và **Production** (Docker + PostgreSQL + S3-compatible/Object Storage + HTTPS + tên miền riêng + backup/restore). Có thể chuyển sang máy chủ khác mà không mất dữ liệu bằng backup/restore ở mục 7.

> Máy phát triển hiện tại chưa cài Docker, vì vậy `Dockerfile`/`docker-compose.yml` được viết theo chuẩn và **chưa được chạy thử trong môi trường này** – hãy kiểm tra lại ở lần deploy đầu tiên (xem ghi chú trong `PROJECT_STATUS.md`).

---

## 1. Kiến trúc triển khai đề xuất

```
Internet ──HTTPS──▶ Reverse Proxy (Caddy/Nginx/Cloudflare) ──▶ app:3000 (Next.js standalone)
                                                                    │
                                                    ┌───────────────┴───────────────┐
                                                    ▼                               ▼
                                        db:5432 (PostgreSQL 18)        S3-compatible storage
                                        volume nea_pgdata              (hoặc volume nea_uploads nếu STORAGE_DRIVER=local)
```

Một máy chủ VPS 2 vCPU / 4 GB RAM (Ubuntu 24.04, Node 22 hoặc chỉ Docker) là đủ cho quy mô hàng nghìn sản phẩm.

---

## 2. Chuẩn bị

1. VPS có Docker Engine + Docker Compose plugin (`docker --version`, `docker compose version`).
2. Tên miền trỏ A/AAAA record về IP máy chủ (vd `neastationery.vn`, `www.neastationery.vn`).
3. Tạo file `.env` production trên máy chủ từ `.env.example` và điền:

```env
NEXT_PUBLIC_SITE_URL="https://neastationery.vn"
AUTH_SECRET="<openssl rand -hex 48>"
AUTH_TRUST_HOST="true"
TZ="Asia/Ho_Chi_Minh"
CRON_SECRET="<openssl rand -hex 32>"

POSTGRES_USER="nea"
POSTGRES_PASSWORD="<mật khẩu mạnh>"
POSTGRES_DB="nea_stationery"
APP_PORT="3000"          # chỉ nên bind nội bộ hoặc sau reverse proxy

STORAGE_DRIVER="s3"      # hoặc "local" (dùng volume nea_uploads)
S3_ENDPOINT="..."        # xem docs/STORAGE.md
S3_REGION="auto"
S3_BUCKET="nea-media"
S3_ACCESS_KEY_ID="..."
S3_SECRET_ACCESS_KEY="..."
S3_PUBLIC_URL="https://media.neastationery.vn"

PAYMENT_TEST_MODE="false"
PAYOS_CLIENT_ID="..."
PAYOS_API_KEY="..."
PAYOS_CHECKSUM_KEY="..."
# VNPAY_*, MOMO_*, ZALOPAY_* khi cần
```

**Không commit `.env`.** Phân quyền `chmod 600 .env`, chỉ user deploy đọc được.

---

## 3. Triển khai bằng Docker Compose

```bash
git clone <repo-url> nea-stationery && cd nea-stationery   # hoặc copy thư mục dự án
# tạo .env như mục 2
docker compose build                 # build image (multi-stage, Next.js standalone)
docker compose up -d                 # khởi động db + app
docker compose logs -f app           # xem migration & server khởi động
curl -fsS http://127.0.0.1:3000/api/health
```

- Entry point của container tự chờ DB → chạy `npx prisma migrate deploy` → `node server.js`.
- Dữ liệu bền vững:
  - `nea_pgdata` – dữ liệu PostgreSQL.
  - `nea_uploads` – media khi `STORAGE_DRIVER=local` (khi dùng S3 thì không cần volume này).
- Cập nhật phiên bản:
  ```bash
  git pull
  docker compose build app
  docker compose up -d app          # migration tự chạy trong entrypoint
  ```

### Seed dữ liệu (chỉ lần đầu / môi trường thử nghiệm)

```bash
docker compose exec app npx tsx prisma/seed.ts
```
Production kinh doanh thật: **không seed** hoặc chạy `db:clear-sample` sau khi seed để xóa dữ liệu mẫu. Tài khoản admin đầu tiên: dùng `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` khác mặc định khi seed, hoặc tạo trực tiếp bằng seed rồi đổi mật khẩu ngay trong `/admin/nhan-vien`.

---

## 4. Tên miền & HTTPS

### Cách A – Caddy (đơn giản nhất, tự xin Let's Encrypt)

`/etc/caddy/Caddyfile` trên máy chủ:

```
neastationery.vn, www.neastationery.vn {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        -Server
    }
}
```
`sudo systemctl reload caddy`. Nếu upload video lớn qua Caddy: thêm `request_body { max_size 64MB }`.

### Cách B – Nginx + Certbot

```nginx
server {
    listen 80;
    server_name neastationery.vn www.neastationery.vn;
    return 301 https://neastationery.vn$request_uri;
}
server {
    listen 443 ssl http2;
    server_name neastationery.vn www.neastationery.vn;
    ssl_certificate     /etc/letsencrypt/live/neastationery.vn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/neastationery.vn/privkey.pem;
    client_max_body_size 64m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    # Nếu STORAGE_DRIVER=local và uploads nằm ngoài public: phục vụ /uploads từ volume
}
```
Lấy chứng chỉ: `sudo certbot --nginx -d neastationery.vn -d www.neastationery.vn`.

Sau khi có HTTPS:
- `NEXT_PUBLIC_SITE_URL=https://neastationery.vn` (bắt buộc đúng, dùng cho canonical, sitemap, returnUrl thanh toán, link đặt lại mật khẩu).
- Cookie giỏ hàng & session tự bật `Secure` khi `NODE_ENV=production`.
- (Tùy chọn) Cloudflare proxy + SSL Full (strict).

---

## 5. Biến thể không dùng Docker (VPS thuần Node)

Phù hợp nếu muốn dùng PostgreSQL cài sẵn trên VPS:

```bash
# Yêu cầu: Node 22, PostgreSQL 16+, ffmpeg (tùy chọn)
npm ci
npx prisma generate
npm run build
npx prisma migrate deploy
NODE_ENV=production npm run start      # cổng 3000
```
Quản lý tiến trình bằng **systemd** hoặc **pm2**:

```ini
# /etc/systemd/system/nea.service
[Unit]
Description=NEA Stationery
After=network.target postgresql.service
[Service]
WorkingDirectory=/opt/nea-stationery
EnvironmentFile=/opt/nea-stationery/.env
ExecStart=/usr/bin/npm run start
Restart=always
User=nea
[Install]
WantedBy=multi-user.target
```

- Lưu ý `output: "standalone"` trong `next.config.ts`: có thể chạy trực tiếp `node .next/standalone/server.js` sau khi copy `.next/static` và `public` vào `.next/standalone` (Dockerfile đã làm sẵn).
- Đặt `UPLOAD_DIR` (nếu local) tới thư mục bền vững, ví dụ `/var/lib/nea/uploads` và cấu hình Nginx `location /uploads/ { alias /var/lib/nea/uploads/; }` nếu thư mục ngoài `public`.

---

## 6. Cron định kỳ

Thêm crontab trên máy chủ (hoặc cron job ngoài gọi HTTP):

```cron
# Hủy đơn quá hạn thanh toán mỗi 5 phút
*/5 * * * * curl -fsS -X POST -H "x-cron-secret: <CRON_SECRET>" https://neastationery.vn/api/payments/expire >/dev/null 2>&1
# Backup DB + media hằng ngày 02:00 (khi chạy trực tiếp trên máy)
0 2 * * * cd /opt/nea-stationery && /usr/bin/npm run backup >> /var/log/nea-backup.log 2>&1
```
Với Docker, backup DB bằng cron trên host:
```cron
0 2 * * * docker compose -f /opt/nea-stationery/docker-compose.yml exec -T db pg_dump -U nea nea_stationery | gzip > /opt/backups/nea-db-$(date +\%Y\%m\%d-\%H\%M\%S).sql.gz
```

---

## 7. Backup & Restore (không mất dữ liệu khi đổi máy chủ)

### Backup
```bash
npm run backup
# → backups/nea-db-<timestamp>.sql.gz  (pg_dump, gồm schema + dữ liệu)
# → backups/nea-media-<timestamp>.tar.gz (public/uploads nếu dùng local)
```
- Docker: xem lệnh cron ở mục 6 + backup volume uploads (docs/STORAGE.md mục 6); với S3 bật versioning/rclone.
- Nên đẩy file backup sang nơi khác (S3 bucket riêng / máy backup) – **không để chung máy chủ**.
- Kiểm thử restore định kỳ trên môi trường staging.

### Restore sang máy mới
1. Cài PostgreSQL (hoặc dùng service `db` của Compose), tạo database rỗng.
2. Khôi phục:
   ```bash
   # Trực tiếp
   npm run restore -- /path/nea-db-<timestamp>.sql.gz /path/nea-media-<timestamp>.tar.gz
   # Docker (DB): 
   gunzip -c backups/nea-db-XXX.sql.gz | docker compose exec -T db psql -U nea -d nea_stationery
   # Media local:
   docker run --rm -v nea_uploads:/data -v "$PWD/backups":/backup alpine sh -c "rm -rf /data/* && tar -xzf /backup/nea-media-XXX.tar.gz -C /data"
   ```
3. Cấu hình `.env` (DATABASE_URL, AUTH_SECRET, S3 keys, domain), `docker compose up -d` hoặc `npm run build && npm run start`.
4. Kiểm tra `/api/health`, đăng nhập admin, mở vài đơn cũ, ảnh sản phẩm, tồn kho.

> Đổi `AUTH_SECRET` sẽ đăng xuất toàn bộ phiên – giữ nguyên khi migrate để người dùng không bị logout.

---

## 8. Vận hành & giám sát

- Health check: `GET /api/health` → `200 {"status":"ok","database":"ok"}` (dùng cho Docker healthcheck/uptime monitor).
- Log: `docker compose logs -f app` (không ghi secret; log lỗi thanh toán/webhook có mức cảnh báo).
- Nhật ký hoạt động quản trị: `/admin/nhat-ky`.
- Tài nguyên: image Node ~ vài trăm MB; Postgres + media tùy dữ liệu. Ảnh đã nén WebP < 2MB, video ≤ 30MB (khuyến nghị lưu video trên S3/CDN khi nhiều).
- Bảo mật file cấu hình: `.env` quyền `600`; không mở cổng 5432 của DB ra Internet; tường lửa chỉ mở 80/443.
- **Không chạy `npm run db:reset` trên production** (xóa toàn bộ dữ liệu). `db:clear-sample` chỉ xóa bản ghi `isSample = true`.

---

## 9. Checklist go-live

- [ ] `.env` production đầy đủ; `AUTH_SECRET`, `POSTGRES_PASSWORD`, `CRON_SECRET` là chuỗi ngẫu nhiên mạnh; quyền file 600; `.env` không nằm trong Git.
- [ ] `PAYMENT_TEST_MODE=false`; key thanh toán thật đã điền; webhook payOS đã cấu hình & test thành công.
- [ ] Domain + HTTPS hoạt động; `NEXT_PUBLIC_SITE_URL` đúng `https://...`; HTTP tự chuyển HTTPS; HSTS bật.
- [ ] `db:clear-sample` đã chạy (hoặc không seed dữ liệu mẫu); không còn sản phẩm/đơn/banner mẫu.
- [ ] Đổi mật khẩu `admin@nea.local`, xóa/khóa `sales@`, `warehouse@`, `orders@`, `khachhang@nea.local` mẫu; tạo tài khoản nhân viên thật theo vai trò tối thiểu.
- [ ] Thông tin ngân hàng, hotline, địa chỉ, email, mạng xã hội, chính sách, banner, logo đã cập nhật trong `/admin`.
- [ ] S3 bucket đã cấu hình public read/CDN & test upload ảnh/video từ admin; `STORAGE_DRIVER` đúng.
- [ ] Cron `/api/payments/expire` chạy; backup tự động hằng ngày và đã thử restore 1 lần.
- [ ] Kiểm tra luồng thật: 1 đơn COD, 1 đơn chuyển khoản (xác nhận thủ công), 1 đơn payOS sandbox/production, 1 đơn hủy & hoàn kho; kiểm tra Dashboard, tồn kho, in phiếu đóng gói.
- [ ] Rà soát `robots.txt`, `sitemap.xml`, Google Search Console (tùy chọn); không index `/admin`, `/gio-hang`, `/thanh-toan`, `/don-hang`.
- [ ] Có kế hoạch mã nguồn dự phòng (private Git) & người phụ trách vận hành.

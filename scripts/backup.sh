#!/usr/bin/env bash
# Sao lưu database PostgreSQL + thư mục media upload.
# Chạy: npm run backup
# Kết quả: backups/nea-db-<timestamp>.sql.gz, backups/nea-media-<timestamp>.tar.gz
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

: "${DATABASE_URL:?DATABASE_URL chưa được cấu hình (xem .env)}"

PGBIN="${PGBIN:-$(dirname "$(command -v pg_dump 2>/dev/null || echo /opt/homebrew/opt/postgresql@18/bin/pg_dump)")}"
PG_DUMP="$PGBIN/pg_dump"
if [ ! -x "$PG_DUMP" ]; then
  PG_DUMP="$(command -v pg_dump || true)"
fi
if [ -z "$PG_DUMP" ] || [ ! -x "$PG_DUMP" ]; then
  echo "✗ Không tìm thấy pg_dump. Cài PostgreSQL hoặc export PGBIN." >&2
  exit 1
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p backups
DB_FILE="backups/nea-db-$STAMP.sql.gz"
MEDIA_FILE="backups/nea-media-$STAMP.tar.gz"

# pg_dump không chấp nhận query string kiểu Prisma (?schema=public) → lược bỏ
DB_URL="${DATABASE_URL%%\?*}"

echo "→ Sao lưu database..."
# Không đưa mật khẩu/DB URL ra log
"$PG_DUMP" "$DB_URL" --no-owner --no-privileges | gzip > "$DB_FILE.part"
mv "$DB_FILE.part" "$DB_FILE"
echo "  ✓ $DB_FILE ($(du -h "$DB_FILE" | cut -f1))"

echo "→ Sao lưu media (public/uploads)..."
if [ -d public/uploads ]; then
  tar -czf "$MEDIA_FILE" public/uploads
  echo "  ✓ $MEDIA_FILE ($(du -h "$MEDIA_FILE" | cut -f1))"
else
  echo "  ! Không có thư mục public/uploads – bỏ qua"
fi

if [ "${STORAGE_DRIVER:-local}" = "s3" ]; then
  echo "  ! Đang dùng S3-compatible storage: hãy sao lưu bucket bằng công cụ của nhà cung cấp (rclone/aws s3 sync)."
fi

echo "→ Giữ 14 bản backup gần nhất (tự động dọn bản cũ)..."
ls -1t backups/nea-db-*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm -f
ls -1t backups/nea-media-*.tar.gz 2>/dev/null | tail -n +15 | xargs -r rm -f

echo "Hoàn tất. Để khôi phục: npm run restore -- backups/nea-db-$STAMP.sql.gz"

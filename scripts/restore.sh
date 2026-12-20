#!/usr/bin/env bash
# Khôi phục database + media từ bản backup.
# Chạy: npm run restore -- backups/nea-db-YYYYMMDD-HHMMSS.sql.gz [backups/nea-media-...tar.gz]
# LƯU Ý: Dừng website trước khi khôi phục để tránh ghi đè dữ liệu.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

DB_BACKUP="${1:-}"
MEDIA_BACKUP="${2:-}"
if [ -z "$DB_BACKUP" ] || [ ! -f "$DB_BACKUP" ]; then
  echo "Cách dùng: npm run restore -- backups/nea-db-YYYYMMDD-HHMMSS.sql.gz [backups/nea-media-YYYYMMDD-HHMMSS.tar.gz]" >&2
  exit 1
fi
: "${DATABASE_URL:?DATABASE_URL chưa được cấu hình (xem .env)}"

PGBIN="${PGBIN:-$(dirname "$(command -v psql 2>/dev/null || echo /opt/homebrew/opt/postgresql@18/bin/psql)")}"
PSQL="$PGBIN/psql"
if [ ! -x "$PSQL" ]; then
  PSQL="$(command -v psql || true)"
fi
if [ -z "$PSQL" ] || [ ! -x "$PSQL" ]; then
  echo "✗ Không tìm thấy psql. Cài PostgreSQL hoặc export PGBIN." >&2
  exit 1
fi

echo "⚠  Bạn sắp GHI ĐÈ dữ liệu hiện tại của database bằng: $DB_BACKUP"
read -r -p "Nhập 'yes' để tiếp tục: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  echo "Đã hủy."
  exit 1
fi

echo "→ Xóa schema public hiện tại và khôi phục từ backup..."
# psql không chấp nhận query string kiểu Prisma (?schema=public) → lược bỏ
DB_URL="${DATABASE_URL%%\?*}"
"$PSQL" "$DB_URL" -v ON_ERROR_STOP=1 -c "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"
gunzip -c "$DB_BACKUP" | "$PSQL" "$DB_URL" -v ON_ERROR_STOP=1 >/dev/null
echo "  ✓ Khôi phục database xong"

if [ -n "$MEDIA_BACKUP" ] && [ -f "$MEDIA_BACKUP" ]; then
  echo "→ Khôi phục media..."
  rm -rf public/uploads.old
  if [ -d public/uploads ]; then mv public/uploads public/uploads.old; fi
  tar -xzf "$MEDIA_BACKUP"
  echo "  ✓ Khôi phục media xong (bản cũ: public/uploads.old)"
fi

echo "→ Chạy prisma migrate deploy để đồng bộ schema (nếu backup cũ hơn migration hiện tại)..."
npx prisma migrate deploy

echo "Hoàn tất. Hãy khởi động lại website và kiểm tra /api/health."

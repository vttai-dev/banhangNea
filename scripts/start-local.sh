#!/usr/bin/env bash
# Khởi động môi trường phát triển local trên macOS (Apple Silicon):
# 1) Dựng cluster PostgreSQL riêng trong thư mục dự án (.pgdata, cổng 5433) nếu chưa có
# 2) Tạo database nea_stationery
# 3) Chạy migration + seed dữ liệu mẫu (chỉ lần đầu)
# 4) Khởi động Next.js ở chế độ dev
set -euo pipefail
cd "$(dirname "$0")/.."

PGBIN="${PGBIN:-/opt/homebrew/opt/postgresql@18/bin}"
PGPORT="${PGPORT:-5433}"
export PGBIN PGPORT

if [ ! -x "$PGBIN/pg_ctl" ]; then
  echo "✗ Không tìm thấy PostgreSQL tại $PGBIN"
  echo "  Cài bằng: brew install postgresql@18  (hoặc export PGBIN=/Applications/Postgres.app/Contents/Versions/latest/bin)"
  exit 1
fi

echo "→ Kiểm tra cluster PostgreSQL local (.pgdata, cổng $PGPORT)..."
if [ ! -f .pgdata/PG_VERSION ]; then
  echo "  Chưa có cluster – khởi tạo mới trong .pgdata"
  mkdir -p .pgdata
  "$PGBIN/initdb" -D .pgdata -U postgres --encoding=UTF8 --locale=C -A trust >/dev/null
  {
    echo "port = $PGPORT"
    echo "unix_socket_directories = '/tmp'"
  } >> .pgdata/postgresql.conf
fi

if ! "$PGBIN/pg_isready" -p "$PGPORT" -h localhost >/dev/null 2>&1; then
  echo "  Khởi động PostgreSQL..."
  "$PGBIN/pg_ctl" -D .pgdata -l .pgdata/server.log start >/dev/null
fi

echo "→ Đảm bảo database nea_stationery tồn tại..."
if ! "$PGBIN/psql" -p "$PGPORT" -U postgres -h localhost -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='nea_stationery'" | grep -q 1; then
  "$PGBIN/psql" -p "$PGPORT" -U postgres -h localhost -d postgres -c "CREATE DATABASE nea_stationery;" >/dev/null
  echo "  ✓ Đã tạo database"
fi

if [ ! -f .env ]; then
  echo "→ Tạo .env từ .env.example (hãy đổi AUTH_SECRET trước khi triển khai thật!)"
  cp .env.example .env
  if command -v openssl >/dev/null 2>&1; then
    sed -i '' "s|^AUTH_SECRET=.*|AUTH_SECRET=\"$(openssl rand -hex 32)\"|" .env
  fi
fi

echo "→ Chạy migration..."
npx prisma migrate deploy

PRODUCT_COUNT=$("$PGBIN/psql" -p "$PGPORT" -U postgres -h localhost -d nea_stationery -tAc 'SELECT COUNT(*) FROM "Product";' 2>/dev/null || echo 0)
if [ "$PRODUCT_COUNT" = "0" ]; then
  echo "→ Database trống – chạy seed dữ liệu mẫu (mất khoảng 1 phút)..."
  npx tsx prisma/seed.ts
else
  echo "→ Đã có $PRODUCT_COUNT sản phẩm – bỏ qua seed."
fi

echo "→ Khởi động website: http://localhost:3000 (admin: /admin)"
exec npm run dev

#!/bin/sh
set -e

echo "[entrypoint] Chờ database sẵn sàng..."
# Thử kết nối tối đa 30 lần (mỗi lần 2s)
i=0
until npx prisma db execute --stdin <<'SQL' >/dev/null 2>&1
SELECT 1;
SQL
do
  i=$((i + 1))
  if [ "$i" -ge 30 ]; then
    echo "[entrypoint] Không kết nối được DATABASE_URL sau 60s – dừng."
    exit 1
  fi
  sleep 2
done

echo "[entrypoint] Chạy Prisma migrate deploy..."
npx prisma migrate deploy

echo "[entrypoint] Khởi động Next.js standalone server..."
exec node server.js

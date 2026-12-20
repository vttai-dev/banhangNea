# ─────────────────────────────────────────────────────────────
# Dockerfile đa tầng cho NEA Stationery (Next.js 15 standalone)
# Build:  docker build -t nea-stationery .
# Run:    docker run --env-file .env -p 3000:3000 -v nea_uploads:/app/public/uploads nea-stationery
# ─────────────────────────────────────────────────────────────

FROM node:22-alpine AS base
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

# 1. Cài dependencies (dùng lockfile để tái lập chính xác)
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# 2. Build Next.js (không cần DB: các trang đọc DB được đánh dấu dynamic)
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Giá trị giả chỉ phục vụ bước build – runtime sẽ được thay bằng biến môi trường thật
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build_only?schema=public"
ENV AUTH_SECRET="build-only-secret-not-for-runtime"
RUN npx prisma generate && npm run build

# 3. Runner gọn: standalone server + static + public + Prisma CLI để migrate
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Prisma CLI + schema/migrations để chạy `prisma migrate deploy` khi container khởi động
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY docker-entrypoint.sh ./docker-entrypoint.sh

RUN chmod +x ./docker-entrypoint.sh \
  && mkdir -p public/uploads \
  && chown -R nextjs:nodejs public/uploads

USER nextjs
EXPOSE 3000

# Healthcheck nội bộ (Compose/Orchestrator có thể dùng)
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:${PORT}/api/health || exit 1

CMD ["sh", "./docker-entrypoint.sh"]

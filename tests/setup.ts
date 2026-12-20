// Nạp biến môi trường từ .env cho test (Vitest không tự nạp)
try {
  process.loadEnvFile?.(".env");
} catch {
  /* bỏ qua */
}

process.env.TZ = "Asia/Ho_Chi_Minh";
if (!process.env.AUTH_SECRET) process.env.AUTH_SECRET = "test-secret-do-not-use-in-production";

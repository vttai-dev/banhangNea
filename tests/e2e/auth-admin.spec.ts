import { expect, test } from "@playwright/test";

/**
 * E2E xác thực & phân quyền:
 * - Khách chưa đăng nhập không vào được /admin.
 * - SUPER_ADMIN đăng nhập, xem dashboard, đơn hàng, sản phẩm.
 * - ORDER_STAFF chỉ xem đơn, không vào được cài đặt.
 * - Khách hàng (role CUSTOMER) không được coi là nhân viên.
 */

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).not.toHaveURL(/\/dang-nhap/);
}

test.describe("Bảo vệ khu vực quản trị", () => {
  test("khách chưa đăng nhập bị chuyển về trang đăng nhập", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dang-nhap/);
    await expect(page.getByText(/callbackUrl|Đăng nhập/).first()).toBeVisible();

    const res = await page.request.get("/api/admin/dashboard");
    expect(res.status()).toBe(401);
  });

  test("SUPER_ADMIN đăng nhập, Dashboard hiển thị dữ liệu thật từ DB", async ({ page }) => {
    await login(page, "admin@nea.local", "NeaAdmin@2026");
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible();
    await expect(page.getByText(/Tổng đơn hàng/i).first()).toBeVisible();
    // Doanh thu/đơn mẫu từ seed
    await expect(page.getByText(/Đã bán/i).first()).toBeVisible();

    // Đơn hàng mẫu hiện trong admin
    await page.goto("/admin/don-hang");
    await expect(page.getByRole("heading", { name: "Quản lý đơn hàng" })).toBeVisible();
    await expect(page.locator("a[href^='/admin/don-hang/']").first()).toBeVisible({ timeout: 15_000 });
    // Có nhãn COD (đơn mẫu)
    await expect(page.getByText(/Thanh toán khi nhận hàng/).first()).toBeVisible();

    // Sản phẩm mẫu hiện trong admin
    await page.goto("/admin/san-pham");
    await expect(page.getByRole("heading", { name: "Quản lý sản phẩm" })).toBeVisible();
    await expect(page.locator("a[href^='/admin/san-pham/']").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/SKU NEA-/).first()).toBeVisible();
  });

  test("ORDER_STAFF xem được đơn nhưng không vào được Cài đặt hệ thống / Nhân viên", async ({ page }) => {
    await login(page, "orders@nea.local", "NeaDon@2026");
    await page.goto("/admin/don-hang");
    await expect(page.getByRole("heading", { name: "Quản lý đơn hàng" })).toBeVisible();

    await page.goto("/admin/cai-dat");
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto("/admin/nhan-vien");
    await expect(page).toHaveURL(/\/admin$/);

    const res = await page.request.get("/api/admin/settings");
    expect(res.status()).toBe(403);
  });

  test("tài khoản CUSTOMER không được truy cập trang quản trị", async ({ page }) => {
    await login(page, "khachhang@nea.local", "NeaKhach@2026");
    await page.goto("/admin");
    await expect(page).toHaveURL(/^(?!.*\/admin).*$/);
    // API quản trị trả 403 với khách hàng
    const res = await page.request.get("/api/admin/orders");
    expect([401, 403]).toContain(res.status());
  });

  test("API quản trị có kiểm tra quyền và validate đầu vào", async ({ request }) => {
    // Chưa đăng nhập
    const res = await request.get("/api/admin/products");
    expect(res.status()).toBe(401);

    // Webhook payOS từ chối chữ ký sai (không cần đăng nhập)
    const badWebhook = await request.post("/api/payments/webhook/payos", {
      data: { code: "00", success: true, data: { orderCode: 1, amount: 1 }, signature: "bad" },
    });
    expect(badWebhook.status()).toBe(400);
  });
});

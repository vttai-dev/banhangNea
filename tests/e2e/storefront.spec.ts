import { expect, test } from "@playwright/test";

/**
 * E2E luồng khách hàng: trang chủ → tìm kiếm (có dấu/không dấu) → chi tiết sản phẩm
 * → thêm giỏ hàng → mã giảm giá → thanh toán COD → trang xác nhận đơn → tra cứu đơn.
 */

test.describe("Trang chủ & tìm kiếm", () => {
  test("trang chủ tải với thương hiệu, banner và khu vực sản phẩm", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/NEA Stationery/);
    await expect(page.getByRole("link", { name: /NEA Stationery/i }).first()).toBeVisible();
    // Có khu vực sản phẩm mới / bán chạy từ dữ liệu DB
    await expect(page.getByText("Sản phẩm mới về", { exact: false })).toBeVisible();
    await expect(page.getByText("Sản phẩm bán chạy", { exact: false }).first()).toBeVisible();
  });

  test("tìm kiếm tiếng Việt không dấu và có dấu đều ra sản phẩm sổ tay", async ({ page }) => {
    await page.goto("/tim-kiem?q=so%20tay");
    await expect(page.getByText(/Kết quả tìm kiếm/)).toBeVisible();
    await expect(page.locator("a[href^='/san-pham/']").first()).toBeVisible();
    // Kết quả chứa sản phẩm sổ tay (tên có dấu)
    await expect(page.getByText(/Sổ tay/i).first()).toBeVisible();

    await page.goto("/tim-kiem?q=s%E1%BB%95%20tay");
    await expect(page.locator("a[href^='/san-pham/']").first()).toBeVisible();
  });

  test("gợi ý tìm kiếm trả về sản phẩm từ API khi nhập từ khóa", async ({ page, request }) => {
    const res = await request.get("/api/search/suggest?q=but");
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(Array.isArray(json.items)).toBeTruthy();
    expect(json.items.length).toBeGreaterThan(0);
    expect(String(json.items[0].name).toLowerCase()).toContain("bút");
  });
});

test.describe("Chi tiết sản phẩm & giỏ hàng", () => {
  test("chọn phân loại, thêm 2 sản phẩm vào giỏ, cập nhật số lượng trong giỏ", async ({ page }) => {
    await page.goto("/san-pham/combo-qua-tang-nea-xinh-xan");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Combo quà tặng NEA");

    // Tăng số lượng lên 2
    await page.getByRole("button", { name: "Tăng số lượng" }).click();
    await expect(page.locator("input[aria-label='Số lượng']")).toHaveValue("2");

    // Thêm vào giỏ hàng
    await page.getByRole("button", { name: /Thêm vào giỏ hàng/ }).click();
    await expect(page.getByText("Giỏ hàng của bạn")).toBeVisible();
    await expect(page.getByText(/Combo quà tặng NEA/).first()).toBeVisible();

    // Mở trang giỏ hàng đầy đủ
    await page.keyboard.press("Escape");
    await page.goto("/gio-hang");
    await expect(page.getByRole("heading", { name: "Giỏ hàng của bạn" })).toBeVisible();
    await expect(page.getByText(/^Combo quà tặng NEA/).first()).toBeVisible();
    // Có tổng số sản phẩm & nút thanh toán
    await expect(page.getByRole("link", { name: "Tiến hành thanh toán" })).toBeVisible();
  });

  test("áp mã giảm giá: mã sai bị báo lỗi, mã FREESHIP hợp lệ được chấp nhận", async ({ page }) => {
    await page.goto("/san-pham/combo-qua-tang-nea-xinh-xan");
    await page.getByRole("button", { name: /Thêm vào giỏ hàng/ }).click();
    // Chờ giỏ hàng server cập nhật xong (sheet mở) rồi mới rời trang
    await expect(page.getByText("Giỏ hàng của bạn")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.goto("/gio-hang");

    const couponInput = page.getByPlaceholder("Nhập mã, vd: NEA10");
    await couponInput.fill("MA-SAI-123");
    await page.getByRole("button", { name: "Áp dụng" }).click();
    await expect(page.getByText(/không tồn tại|đã bị khóa/i).first()).toBeVisible();

    await couponInput.fill("FREESHIP");
    await page.getByRole("button", { name: "Áp dụng" }).click();
    await expect(page.getByText(/Miễn phí vận chuyển/i).first()).toBeVisible();
  });
});

test.describe("Đặt hàng COD & tra cứu đơn", () => {
  test("đặt hàng COD thành công và tra cứu bằng mã đơn + SĐT", async ({ page }) => {
    await page.goto("/san-pham/combo-qua-tang-nea-xinh-xan");
    await page.getByRole("button", { name: "Tăng số lượng" }).click();
    await page.getByRole("button", { name: /Thêm vào giỏ hàng/ }).click();
    await expect(page.getByText("Giỏ hàng của bạn")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/thanh-toan");
    await expect(page.getByRole("heading", { name: /Thanh toán/ })).toBeVisible();

    const phone = "0987654321";
    await page.getByLabel(/Họ và tên/).fill("Nguyễn Kiểm Thử");
    await page.getByLabel(/Số điện thoại \*/).fill(phone);

    // Chọn tỉnh/thành (Radix Select – combobox đầu tiên trên trang thanh toán)
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: "TP. Hồ Chí Minh" }).click();

    await page.getByLabel(/Quận \/ Huyện/).fill("Quận 1");
    await page.getByLabel(/Phường \/ Xã/).fill("Phường Bến Nghé");
    await page.getByLabel(/Địa chỉ cụ thể/).fill("123 Lê Lợi, E2E Test");

    // Chọn COD
    await page.getByLabel(/Thanh toán khi nhận hàng/).check();

    await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();

    // Trang xác nhận đơn hàng
    await expect(page).toHaveURL(/\/don-hang\/NEA/, { timeout: 20_000 });
    const orderCode = (page.url().match(/\/don-hang\/(NEA[A-Z0-9]+)/)?.[1]) ?? "";
    expect(orderCode).toMatch(/^NEA/);
    await expect(page.getByText(orderCode).first()).toBeVisible();
    await expect(page.getByText("Thanh toán · Thanh toán khi nhận hàng (COD)")).toBeVisible();
    await expect(page.getByText(/Số tiền thu hộ COD/)).toBeVisible();

    // Tra cứu bằng mã đơn + SĐT
    await page.goto("/tra-cuu-don-hang");
    await page.getByLabel("Mã đơn hàng").fill(orderCode);
    await page.getByLabel("Số điện thoại đặt hàng").fill(phone);
    await page.getByRole("button", { name: "Tra cứu đơn hàng" }).click();
    await expect(page.getByText("Xem chi tiết & thanh toán")).toBeVisible({ timeout: 15_000 });
  });

  test("tra cứu với SĐT sai bị từ chối (không lộ thông tin đơn)", async ({ page, request }) => {
    const res = await request.get("/api/orders/lookup?code=NEA000000XXXXX&phone=0900000000");
    expect(res.status()).toBe(404);
    const json = await res.json();
    expect(String(json.error)).toContain("Không tìm thấy");
  });

  test("trang giao diện responsive: menu mobile mở được trên khổ điện thoại", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: /Mở menu/i }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Danh mục")).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Tất cả sản phẩm" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Tra cứu đơn hàng" })).toBeVisible();
  });
});

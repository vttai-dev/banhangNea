import { expect, test } from "@playwright/test";

/**
 * Kiểm thử chuyển cảnh & micro-interaction:
 * - Wrapper .page-enter chạy animation fade-in + dịch lên 8px, 220ms, easing mềm.
 * - Điều hướng bằng next/link và nút back hoạt động, animation chạy lại theo route.
 * - Sheet giỏ hàng, trang chi tiết sản phẩm, giỏ hàng, admin vẫn hoạt động bình thường.
 * - prefers-reduced-motion tắt animation/transition.
 */
test.describe("Chuyển cảnh & chuyển động", () => {
  test("trang chủ có wrapper .page-enter với animation fade-in + dịch lên ~220ms", async ({ page }) => {
    await page.goto("/");
    const wrapper = page.locator("main .page-enter").first();
    await expect(wrapper).toBeVisible();
    const style = await wrapper.evaluate((el) => {
      const s = getComputedStyle(el);
      return { name: s.animationName, duration: s.animationDuration, timing: s.animationTimingFunction };
    });
    expect(style.name).toBe("page-enter");
    expect(style.duration).toBe("0.22s");
    expect(style.timing).toContain("cubic-bezier");
  });

  test("điều hướng client-side bằng next/link chạy lại animation; back/forward vẫn hoạt động", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Tất cả sản phẩm" }).first().click();
    await expect(page).toHaveURL(/\/san-pham$/);
    await expect(page.getByRole("heading", { name: "Tất cả sản phẩm" })).toBeVisible();
    const wrapper = page.locator("main .page-enter").first();
    expect(await wrapper.evaluate((el) => getComputedStyle(el).animationName)).toBe("page-enter");

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("main .page-enter").first()).toBeVisible();
    expect(await page.locator("main .page-enter").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("page-enter");
  });

  test("mobile: chi tiết sản phẩm → thêm giỏ (sheet mở) → giỏ hàng, không tràn ngang", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/san-pham/combo-qua-tang-nea-xinh-xan");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Combo quà tặng NEA");
    await expect(page.locator("main .page-enter").first()).toBeVisible();

    await page.getByRole("button", { name: /Thêm vào giỏ hàng/ }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("Giỏ hàng của bạn")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/gio-hang");
    await expect(page.getByRole("heading", { name: "Giỏ hàng của bạn" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("admin: đăng nhập, chuyển trang Sản phẩm có chuyển cảnh, nội dung hiển thị", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.getByLabel("Email").fill("admin@nea.local");
    await page.getByLabel("Mật khẩu").fill("NeaAdmin@2026");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).not.toHaveURL(/\/dang-nhap/);

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible();
    await expect(page.locator(".page-enter").first()).toBeVisible();

    await page.getByRole("link", { name: "Sản phẩm", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Quản lý sản phẩm" })).toBeVisible();
    expect(await page.locator(".page-enter").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("page-enter");
  });
});

test.describe("prefers-reduced-motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("giảm chuyển động: tắt animation chuyển cảnh và transition", async ({ page }) => {
    await page.goto("/");
    const wrapper = page.locator("main .page-enter").first();
    const style = await wrapper.evaluate((el) => {
      const s = getComputedStyle(el);
      return { name: s.animationName, opacity: s.opacity };
    });
    expect(style.name).toBe("none");
    expect(style.opacity).toBe("1");

    const transitionDuration = await page
      .getByRole("link", { name: "Tất cả sản phẩm" })
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(transitionDuration)).toBeLessThan(0.01);
  });
});

import { describe, expect, it } from "vitest";
import {
  calculateTotals,
  effectivePrice,
  findApplicableTier,
  originalPrice,
  roundVnd,
  type TierRule,
} from "@/lib/pricing";

const TIERS: TierRule[] = [
  { minQty: 2, maxQty: 3, discountPercent: 3 },
  { minQty: 4, maxQty: 9, discountPercent: 5 },
  { minQty: 10, maxQty: null, discountPercent: 10 },
];

describe("findApplicableTier – mua nhiều giảm giá", () => {
  it("không giảm khi chỉ mua 1 sản phẩm", () => {
    expect(findApplicableTier(1, TIERS)).toBeNull();
  });

  it("mua 2–3 sản phẩm giảm 3%", () => {
    expect(findApplicableTier(2, TIERS)?.discountPercent).toBe(3);
    expect(findApplicableTier(3, TIERS)?.discountPercent).toBe(3);
  });

  it("mua 4–9 sản phẩm giảm 5%", () => {
    expect(findApplicableTier(4, TIERS)?.discountPercent).toBe(5);
    expect(findApplicableTier(9, TIERS)?.discountPercent).toBe(5);
  });

  it("mua từ 10 sản phẩm giảm 10%", () => {
    expect(findApplicableTier(10, TIERS)?.discountPercent).toBe(10);
    expect(findApplicableTier(100, TIERS)?.discountPercent).toBe(10);
  });

  it("không phụ thuộc thứ tự tier truyền vào", () => {
    const reversed = [...TIERS].reverse();
    expect(findApplicableTier(5, reversed)?.discountPercent).toBe(5);
  });

  it("tier rỗng trả về null", () => {
    expect(findApplicableTier(10, [])).toBeNull();
  });
});

describe("effectivePrice / originalPrice", () => {
  it("ưu tiên giá khuyến mãi khi nhỏ hơn giá bán", () => {
    expect(effectivePrice({ price: 100000, salePrice: 85000 })).toBe(85000);
  });

  it("bỏ qua giá khuyến mãi không hợp lệ (>= giá bán hoặc <= 0)", () => {
    expect(effectivePrice({ price: 100000, salePrice: 120000 })).toBe(100000);
    expect(effectivePrice({ price: 100000, salePrice: 0 })).toBe(100000);
    expect(effectivePrice({ price: 100000, salePrice: null })).toBe(100000);
  });

  it("giá gốc gạch ngang: ưu tiên originalPrice, nếu không có thì lấy price khi đang sale", () => {
    expect(originalPrice({ price: 100000, originalPrice: 120000, salePrice: 85000 })).toBe(120000);
    expect(originalPrice({ price: 100000, originalPrice: null, salePrice: 85000 })).toBe(100000);
    expect(originalPrice({ price: 100000, originalPrice: null, salePrice: null })).toBe(100000);
  });
});

describe("calculateTotals", () => {
  const lines = [
    { variantId: "a", unitPrice: 50000, originalUnitPrice: 60000, quantity: 2, lineTotal: 100000 },
    { variantId: "b", unitPrice: 100000, originalUnitPrice: 100000, quantity: 3, lineTotal: 300000 },
  ];

  it("tính tổng số lượng, tạm tính và giảm giá theo tier (5 món → 5%)", () => {
    const totals = calculateTotals(lines, TIERS.map((t) => ({ ...t, name: "tier" })));
    expect(totals.subtotal).toBe(400000);
    expect(totals.totalQty).toBe(5);
    expect(totals.tierPercent).toBe(5);
    expect(totals.tierDiscount).toBe(20000);
    expect(totals.tierName).toBe("tier");
  });

  it("giỏ rỗng cho tổng bằng 0", () => {
    const totals = calculateTotals([], TIERS);
    expect(totals.subtotal).toBe(0);
    expect(totals.tierDiscount).toBe(0);
    expect(totals.totalQty).toBe(0);
  });
});

describe("roundVnd", () => {
  it("làm tròn về bội số 1.000₫ và không âm", () => {
    expect(roundVnd(123456)).toBe(123000);
    expect(roundVnd(123500)).toBe(124000);
    expect(roundVnd(-5000)).toBe(0);
  });
});

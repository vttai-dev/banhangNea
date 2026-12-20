import { describe, expect, it } from "vitest";
import { escapeHtml, generateOrderCode, normalizeVi, safeJsonParse, slugify } from "@/lib/utils";
import { parseCsv, parseCsvLine } from "@/lib/admin-products";
import { formatVND, orderStatusLabel, paymentMethodLabel, percentOff } from "@/lib/format";

describe("normalizeVi – tìm kiếm tiếng Việt có dấu / không dấu", () => {
  it("bỏ dấu tiếng Việt và chữ thường", () => {
    expect(normalizeVi("Bút gel NEA Pastel")).toBe("but gel nea pastel");
    expect(normalizeVi("Sổ tay A5 bìa da")).toBe("so tay a5 bia da");
    expect(normalizeVi("ĐỒ DÙNG HỌC TẬP")).toBe("do dung hoc tap");
  });

  it("có dấu và không dấu cho cùng kết quả tìm kiếm", () => {
    expect(normalizeVi("bút highlight")).toBe(normalizeVi("but highlight"));
    expect(normalizeVi("Sổ tay mini A7")).toBe(normalizeVi("so tay mini a7"));
  });

  it("bỏ ký tự đặc biệt, gộp khoảng trắng", () => {
    expect(normalizeVi("Bút gel 0.5mm!!!")).toBe("but gel 0 5mm");
    expect(normalizeVi("  nhiều   khoảng   trắng ")).toBe("nhieu khoang trang");
  });
});

describe("slugify", () => {
  it("tạo slug URL thân thiện từ tiếng Việt", () => {
    expect(slugify("Sổ tay A5 bìa da PU Morandi")).toBe("so-tay-a5-bia-da-pu-morandi");
    expect(slugify("Bút gel nét mảnh NEA Pastel 0.5mm")).toBe("but-gel-net-manh-nea-pastel-0-5mm");
    expect(slugify("Đồ dùng học tập")).toBe("do-dung-hoc-tap");
  });
});

describe("generateOrderCode", () => {
  it("có tiền tố NEA, 6 chữ số ngày và 5 ký tự ngẫu nhiên", () => {
    for (let i = 0; i < 20; i++) {
      expect(generateOrderCode()).toMatch(/^NEA\d{6}[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
    }
  });
});

describe("escapeHtml & safeJsonParse", () => {
  it("escape ký tự HTML nguy hiểm", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'a'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;a&#39;"
    );
  });

  it("parse JSON hỏng trả về fallback", () => {
    expect(safeJsonParse("{bad json", { ok: false })).toEqual({ ok: false });
    expect(safeJsonParse('{"ok":true}', { ok: false })).toEqual({ ok: true });
  });
});

describe("format helpers", () => {
  it("format VND", () => {
    const s = formatVND(150000);
    expect(s).toContain("150.000");
    expect(s).toContain("₫");
  });

  it("phần trăm giảm giá", () => {
    expect(percentOff(85000, 100000)).toBe(15);
    expect(percentOff(100000, 100000)).toBe(0);
    expect(percentOff(100000, null)).toBe(0);
  });

  it("nhãn trạng thái đơn & phương thức thanh toán", () => {
    expect(orderStatusLabel("PENDING_CONFIRMATION")).toBe("Chờ xác nhận");
    expect(orderStatusLabel("DELIVERED")).toBe("Đã giao hàng");
    expect(paymentMethodLabel("BANK_TRANSFER")).toContain("VietQR");
  });
});

describe("CSV parser (import sản phẩm)", () => {
  it("tách dòng CSV có ngoặc kép, dấu phẩy và ngoặc kép thoát", () => {
    expect(parseCsvLine('"Bút gel, pastel",25000,"Mô tả ""đặc biệt"""')).toEqual([
      "Bút gel, pastel",
      "25000",
      'Mô tả "đặc biệt"',
    ]);
  });

  it("parse toàn bộ CSV với header chữ hoa/thường", () => {
    const csv = "\uFEFFName,SKU,Price\nBút gel,NEA-01,18000\nSổ tay A5,NEA-02,65000\n";
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ name: "Bút gel", sku: "NEA-01", price: "18000" });
    expect(rows[1].sku).toBe("NEA-02");
  });

  it("CSV chỉ có header trả về mảng rỗng", () => {
    expect(parseCsv("name,sku,price\n")).toEqual([]);
  });
});

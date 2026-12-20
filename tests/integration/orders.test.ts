import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  cancelOrder,
  confirmPayment,
  createOrder,
  expirePendingOrders,
  OrderError,
  updateOrderStatus,
  type CreateOrderInput,
} from "@/lib/orders";
import { cleanupTestData, createTestProduct, ensureTiers, testPhone, uniqueSuffix } from "../helpers/db";

/** Thông tin giao hàng chuẩn TP.HCM: phí khu vực 22.000₫, 500g đầu, thêm 5.000₫/500g */
function shippingInput(phone: string, extra: Partial<CreateOrderInput> = {}): CreateOrderInput {
  return {
    items: [],
    shippingName: "Khách Test",
    shippingPhone: phone,
    shippingEmail: "test@nea.local",
    shippingProvince: "TP. Hồ Chí Minh",
    shippingProvinceCode: "79",
    shippingDistrict: "Quận 1",
    shippingWard: "Phường Bến Nghé",
    shippingAddress: "123 Đường Test",
    note: "",
    paymentMethod: "COD",
    ...extra,
  };
}

const createdOrderIds: string[] = [];
const createdProductIds: string[] = [];
const createdCouponIds: string[] = [];
const createdPhones: string[] = [];

beforeAll(async () => {
  await ensureTiers();
});

afterAll(async () => {
  await cleanupTestData({
    orderIds: createdOrderIds,
    productIds: createdProductIds,
    couponIds: createdCouponIds,
    phones: createdPhones,
  });
  await prisma.$disconnect();
});

describe("Tạo đơn hàng COD – tính giá và giữ tồn kho ở server", () => {
  it("tính lại giá từ DB, áp tier 3% (2 món), phí ship theo khu vực + khối lượng, giữ tồn kho", async () => {
    const t = await createTestProduct({ price: 100000, cost: 60000, stock: 10, weightGram: 300 });
    createdProductIds.push(t.productId);
    const phone = testPhone();
    createdPhones.push(phone);

    // Giả sử client cố gửi kèm giá giả mạo – server bỏ qua vì không dùng giá từ client
    const tampered: CreateOrderInput & { unitPrice?: number; total?: number } = {
      ...shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 2 }] }),
      unitPrice: 1,
      total: 1,
    };
    const { order, payment } = await createOrder(tampered);
    createdOrderIds.push(order.id);

    // 2 × 100.000 = 200.000; tier 2–3 món giảm 3% = 6.000 → 194.000
    // ship: HCM 22.000 + vượt 100g (làm tròn 500g) 5.000 = 27.000
    expect(Number(order.subtotal)).toBe(200000);
    expect(Number(order.tierDiscount)).toBe(6000);
    expect(Number(order.shippingFee)).toBe(27000);
    expect(Number(order.total)).toBe(221000);
    expect(Number(order.codAmount)).toBe(221000);
    expect(order.status).toBe("PENDING_CONFIRMATION");
    expect(order.paymentStatus).toBe("UNPAID");
    expect(payment.method).toBe("COD");
    expect(payment.status).toBe("UNPAID");

    // Snapshot tên sản phẩm & giá tại thời điểm đặt hàng
    const items = await prisma.orderItem.findMany({ where: { orderId: order.id } });
    expect(items).toHaveLength(1);
    expect(Number(items[0].unitPrice)).toBe(100000);
    expect(Number(items[0].costPrice)).toBe(60000);
    expect(items[0].productName).toContain("Sản phẩm test");
    expect(items[0].sku).toBe(t.sku);

    // Tồn kho: giữ chỗ 2, chưa trừ thực
    const inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.quantity).toBe(10);
    expect(inv?.reserved).toBe(2);
    const reserveTxn = await prisma.inventoryTransaction.findFirst({ where: { orderId: order.id, type: "RESERVE" } });
    expect(reserveTxn?.quantity).toBe(-2);

    // Nhật ký trạng thái ban đầu
    const log = await prisma.orderStatusHistory.findMany({ where: { orderId: order.id } });
    expect(log.map((l) => l.toStatus)).toContain("PENDING_CONFIRMATION");

    // Customer được tạo/gắn theo số điện thoại và tăng orderCount
    const customer = await prisma.customer.findFirst({ where: { phone } });
    expect(customer?.orderCount).toBe(1);
  });

  it("từ chối mã giảm giá không tồn tại và giỏ hàng rỗng", async () => {
    const t = await createTestProduct({ price: 80000, stock: 5 });
    createdProductIds.push(t.productId);
    const phone = testPhone();
    createdPhones.push(phone);

    await expect(
      createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: "MA-KHONG-TON-TAI" }))
    ).rejects.toMatchObject({ status: 422 });

    await expect(createOrder(shippingInput(phone, { items: [] }))).rejects.toBeInstanceOf(OrderError);
  });

  it("không bán vượt tồn kho khi nhiều khách mua cùng SKU (5 đơn song song, tồn 3)", async () => {
    const t = await createTestProduct({ price: 50000, stock: 3 });
    createdProductIds.push(t.productId);

    const attempts = await Promise.allSettled(
      Array.from({ length: 5 }, async () => {
        const phone = testPhone();
        createdPhones.push(phone);
        const res = await createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }] }));
        createdOrderIds.push(res.order.id);
        return res.order;
      })
    );

    const fulfilled = attempts.filter((a) => a.status === "fulfilled");
    const rejected = attempts.filter((a): a is PromiseRejectedResult => a.status === "rejected");
    expect(fulfilled).toHaveLength(3);
    expect(rejected).toHaveLength(2);
    for (const r of rejected) {
      expect(r.reason).toBeInstanceOf(OrderError);
      expect((r.reason as OrderError).status).toBe(409);
    }

    const inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.quantity).toBe(3);
    expect(inv?.reserved).toBe(3);
    // Không có đơn nào bị tạo dở dang cho khách thất bại (mỗi khách chỉ 1 đơn)
    const orders = await prisma.order.findMany({ where: { items: { some: { variantId: t.variantId } } } });
    expect(orders).toHaveLength(3);
  });
});

describe("Hủy đơn & hoàn tồn kho", () => {
  it("khách hủy đơn COD trước khi đóng gói: nhả tồn kho, giảm orderCount, ghi lịch sử", async () => {
    const t = await createTestProduct({ price: 80000, stock: 5 });
    createdProductIds.push(t.productId);
    const phone = testPhone();
    createdPhones.push(phone);

    const { order } = await createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 2 }] }));
    createdOrderIds.push(order.id);

    let inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.reserved).toBe(2);

    const cancelled = await cancelOrder(order.id, { byCustomer: true, reason: "Đổi ý" });
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancelReason).toBe("Đổi ý");

    inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.reserved).toBe(0);
    expect(inv?.quantity).toBe(5);

    const releaseTxn = await prisma.inventoryTransaction.findFirst({ where: { orderId: order.id, type: "RELEASE" } });
    expect(releaseTxn?.quantity).toBe(2);

    const logs = await prisma.orderStatusHistory.findMany({ where: { orderId: order.id } });
    expect(logs.map((l) => l.toStatus)).toContain("CANCELLED");

    const customer = await prisma.customer.findFirst({ where: { phone } });
    expect(customer?.orderCount).toBe(0);

    // Không thể hủy lần 2
    await expect(cancelOrder(order.id, { byCustomer: true })).rejects.toMatchObject({ status: 409 });
  });
});

describe("Luồng giao hàng: trừ kho thực, thu COD, cộng doanh số", () => {
  it("CONFIRMED → PACKING → SHIPPING → DELIVERED → COMPLETED", async () => {
    const t = await createTestProduct({ price: 100000, cost: 60000, stock: 10, weightGram: 300 });
    createdProductIds.push(t.productId);
    const phone = testPhone();
    createdPhones.push(phone);

    const { order } = await createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 2 }] }));
    createdOrderIds.push(order.id);
    const expectedTotal = Number(order.total); // 221.000

    await updateOrderStatus(order.id, "CONFIRMED", {});
    await updateOrderStatus(order.id, "PACKING", {});
    await updateOrderStatus(order.id, "SHIPPING", { trackingCode: "TEST-TRACK-001", shippingProvider: "GHN" });

    const shippingOrder = await prisma.order.findUnique({ where: { id: order.id } });
    expect(shippingOrder?.trackingCode).toBe("TEST-TRACK-001");
    expect(shippingOrder?.shippingProvider).toBe("GHN");

    // Chưa giao thì chưa trừ kho thực
    let inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.quantity).toBe(10);
    expect(inv?.reserved).toBe(2);

    // Giao hàng thành công
    await updateOrderStatus(order.id, "DELIVERED", {});
    inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.quantity).toBe(8);
    expect(inv?.reserved).toBe(0);

    const saleTxn = await prisma.inventoryTransaction.findFirst({ where: { orderId: order.id, type: "SALE" } });
    expect(saleTxn?.quantity).toBe(-2);

    const delivered = await prisma.order.findUnique({ where: { id: order.id }, include: { payment: true } });
    expect(delivered?.paymentStatus).toBe("PAID");
    expect(delivered?.paidAt).not.toBeNull();
    expect(delivered?.payment?.status).toBe("PAID");
    expect(Number(delivered?.payment?.paidAmount)).toBe(expectedTotal);

    const product = await prisma.product.findUnique({ where: { id: t.productId } });
    expect(product?.soldCount).toBe(2);

    const customer = await prisma.customer.findFirst({ where: { phone } });
    expect(Number(customer?.totalSpent)).toBe(expectedTotal);

    // Hoàn thành
    await updateOrderStatus(order.id, "COMPLETED", {});
    const completed = await prisma.order.findUnique({ where: { id: order.id } });
    expect(completed?.status).toBe("COMPLETED");
    expect(completed?.completedAt).not.toBeNull();

    // Chuyển trạng thái không hợp lệ bị từ chối
    await expect(updateOrderStatus(order.id, "SHIPPING", {})).rejects.toMatchObject({ status: 409 });
  });
});

describe("Chuyển khoản ngân hàng: xác nhận thủ công & hết hạn thanh toán", () => {
  it("tạo đơn chờ thanh toán có VietQR, xác nhận thanh toán → PENDING_CONFIRMATION, xác nhận lại là idempotent", async () => {
    const t = await createTestProduct({ price: 100000, stock: 5, weightGram: 200 });
    createdProductIds.push(t.productId);
    const phone = testPhone();
    createdPhones.push(phone);

    const { order, payment } = await createOrder(
      shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], paymentMethod: "BANK_TRANSFER" })
    );
    createdOrderIds.push(order.id);

    // 1 × 100.000, không tier, ship HCM 22.000 (200g ≤ 500g) → 122.000
    expect(Number(order.total)).toBe(122000);
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.paymentStatus).toBe("UNPAID");
    expect(order.expiresAt).not.toBeNull();
    expect(payment.method).toBe("BANK_TRANSFER");
    expect(payment.status).toBe("UNPAID");
    expect(payment.transferContent).toBe(order.code);
    expect(payment.qrData).toContain("img.vietqr.io");
    expect(payment.providerOrderId).toBe(order.code);
    const bankInfo = payment.bankInfo as { accountNumber?: string } | null;
    expect(bankInfo?.accountNumber).toBeTruthy();

    const confirmed = await confirmPayment(order.id, { note: "Đã đối chiếu" });
    expect(confirmed.alreadyPaid).toBe(false);
    expect(confirmed.payment.status).toBe("PAID");
    expect(confirmed.order.paymentStatus).toBe("PAID");
    expect(confirmed.order.status).toBe("PENDING_CONFIRMATION");

    const again = await confirmPayment(order.id, {});
    expect(again.alreadyPaid).toBe(true);

    const logs = await prisma.orderStatusHistory.findMany({ where: { orderId: order.id } });
    expect(logs.filter((l) => l.toStatus === "PENDING_CONFIRMATION")).toHaveLength(1);
  });

  it("đơn chờ thanh toán quá hạn bị hủy tự động, hoàn tồn kho, payment EXPIRED", async () => {
    const t = await createTestProduct({ price: 100000, stock: 5, weightGram: 200 });
    createdProductIds.push(t.productId);

    // Đơn A: tạo, xác nhận thanh toán (vẫn giữ chỗ tồn kho đến khi giao)
    const phoneA = testPhone();
    createdPhones.push(phoneA);
    const a = await createOrder(
      shippingInput(phoneA, { items: [{ variantId: t.variantId, quantity: 1 }], paymentMethod: "BANK_TRANSFER" })
    );
    createdOrderIds.push(a.order.id);
    await confirmPayment(a.order.id, {});

    // Đơn B: để quá hạn thanh toán
    const phoneB = testPhone();
    createdPhones.push(phoneB);
    const b = await createOrder(
      shippingInput(phoneB, { items: [{ variantId: t.variantId, quantity: 1 }], paymentMethod: "BANK_TRANSFER" })
    );
    createdOrderIds.push(b.order.id);

    let inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.reserved).toBe(2);

    await prisma.order.update({ where: { id: b.order.id }, data: { expiresAt: new Date(Date.now() - 60_000) } });
    const expiredCount = await expirePendingOrders();
    expect(expiredCount).toBeGreaterThanOrEqual(1);

    const orderB = await prisma.order.findUnique({ where: { id: b.order.id }, include: { payment: true } });
    expect(orderB?.status).toBe("CANCELLED");
    expect(orderB?.paymentStatus).toBe("EXPIRED");
    expect(orderB?.cancelReason).toBe("Hết hạn thanh toán");
    expect(orderB?.payment?.status).toBe("EXPIRED");

    // Đơn A vẫn giữ chỗ 1, đơn B đã nhả
    inv = await prisma.inventory.findUnique({ where: { variantId: t.variantId } });
    expect(inv?.reserved).toBe(1);
    const releaseTxn = await prisma.inventoryTransaction.findFirst({ where: { orderId: b.order.id, type: "RELEASE" } });
    expect(releaseTxn?.quantity).toBe(1);

    // Đơn A vẫn còn PENDING_CONFIRMATION
    const orderA = await prisma.order.findUnique({ where: { id: a.order.id } });
    expect(orderA?.status).toBe("PENDING_CONFIRMATION");
  });
});

describe("Mã giảm giá", () => {
  it("mã phần trăm: giảm đúng, tiêu thụ lượt dùng, chặn vượt usageLimit, hoàn lượt khi hủy đơn", async () => {
    const t = await createTestProduct({ price: 100000, stock: 5, weightGram: 300 });
    createdProductIds.push(t.productId);
    const suffix = uniqueSuffix().toUpperCase();
    const coupon = await prisma.coupon.create({
      data: {
        code: `TSTPCT${suffix}`,
        name: "Test giảm 10%",
        type: "PERCENT",
        value: 10,
        minOrderValue: 50000,
        usageLimit: 1,
        isActive: true,
        isSample: true,
      },
    });
    createdCouponIds.push(coupon.id);

    const phone1 = testPhone();
    createdPhones.push(phone1);
    const first = await createOrder(
      shippingInput(phone1, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: coupon.code })
    );
    createdOrderIds.push(first.order.id);

    // 100.000 - 10% (10.000) + ship 22.000 = 112.000
    expect(Number(first.order.couponDiscount)).toBe(10000);
    expect(Number(first.order.total)).toBe(112000);
    expect(first.order.couponCode).toBe(coupon.code);

    let c = await prisma.coupon.findUnique({ where: { id: coupon.id } });
    expect(c?.usedCount).toBe(1);

    // Lượt dùng đã hết → đơn tiếp theo bị từ chối
    const phone2 = testPhone();
    createdPhones.push(phone2);
    await expect(
      createOrder(shippingInput(phone2, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: coupon.code }))
    ).rejects.toMatchObject({ status: 422 });

    // Hủy đơn đầu → hoàn lượt dùng mã
    await cancelOrder(first.order.id, { byCustomer: true, reason: "Test hoàn mã" });
    c = await prisma.coupon.findUnique({ where: { id: coupon.id } });
    expect(c?.usedCount).toBe(0);
  });

  it("mã FIXED áp dụng đúng số tiền và không giảm quá giá trị đơn", async () => {
    const t = await createTestProduct({ price: 30000, stock: 5, weightGram: 200 });
    createdProductIds.push(t.productId);
    const suffix = uniqueSuffix().toUpperCase();
    const coupon = await prisma.coupon.create({
      data: { code: `TSTFIX${suffix}`, name: "Test giảm 50k", type: "FIXED", value: 50000, minOrderValue: 0, isActive: true, isSample: true },
    });
    createdCouponIds.push(coupon.id);

    const phone = testPhone();
    createdPhones.push(phone);
    const { order } = await createOrder(
      shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: coupon.code })
    );
    createdOrderIds.push(order.id);
    // Giảm tối đa bằng giá trị đơn: 30.000 (không âm)
    expect(Number(order.couponDiscount)).toBe(30000);
    expect(Number(order.total)).toBe(22000); // 0 + ship 22.000
  });

  it("mã FREE_SHIPPING: miễn phí vận chuyển, tổng chỉ còn tiền hàng", async () => {
    const t = await createTestProduct({ price: 100000, stock: 5, weightGram: 300 });
    createdProductIds.push(t.productId);
    const suffix = uniqueSuffix().toUpperCase();
    const coupon = await prisma.coupon.create({
      data: { code: `TSTFREE${suffix}`, name: "Test freeship", type: "FREE_SHIPPING", value: 0, minOrderValue: 0, usageLimit: 5, isActive: true, isSample: true },
    });
    createdCouponIds.push(coupon.id);

    const phone = testPhone();
    createdPhones.push(phone);
    const { order } = await createOrder(
      shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: coupon.code })
    );
    createdOrderIds.push(order.id);
    expect(Number(order.shippingFee)).toBe(0);
    expect(Number(order.shippingDiscount)).toBe(22000);
    expect(Number(order.total)).toBe(100000);
  });

  it("từ chối mã hết hạn, mã chưa đến giờ và mã vượt giới hạn mỗi khách", async () => {
    const t = await createTestProduct({ price: 100000, stock: 5, weightGram: 200 });
    createdProductIds.push(t.productId);
    const suffix = uniqueSuffix().toUpperCase();
    const phone = testPhone();
    createdPhones.push(phone);

    const expired = await prisma.coupon.create({
      data: { code: `TSTEXP${suffix}`, name: "Hết hạn", type: "FIXED", value: 10000, endsAt: new Date(Date.now() - 86400000), isActive: true, isSample: true },
    });
    const future = await prisma.coupon.create({
      data: { code: `TSTFUT${suffix}`, name: "Chưa mở", type: "FIXED", value: 10000, startsAt: new Date(Date.now() + 86400000), isActive: true, isSample: true },
    });
    const limited = await prisma.coupon.create({
      data: { code: `TSTLIM${suffix}`, name: "Mỗi khách 1 lần", type: "FIXED", value: 10000, usageLimit: 10, perCustomerLimit: 1, isActive: true, isSample: true },
    });
    createdCouponIds.push(expired.id, future.id, limited.id);

    await expect(
      createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: expired.code }))
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: future.code }))
    ).rejects.toMatchObject({ status: 422 });

    const ok1 = await createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: limited.code }));
    createdOrderIds.push(ok1.order.id);
    expect(Number(ok1.order.couponDiscount)).toBe(10000);

    await expect(
      createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 1 }], couponCode: limited.code }))
    ).rejects.toMatchObject({ status: 422 });
  });
});

describe("Tier mua nhiều giảm giá trong đơn hàng thật", () => {
  it("mua 4 sản phẩm 50.000₫ → giảm 5% (10.000₫), ship 22.000 + 2×5.000 = 32.000₫", async () => {
    const t = await createTestProduct({ price: 50000, stock: 10, weightGram: 300 });
    createdProductIds.push(t.productId);
    const phone = testPhone();
    createdPhones.push(phone);

    const { order } = await createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 4 }] }));
    createdOrderIds.push(order.id);

    expect(Number(order.subtotal)).toBe(200000);
    expect(Number(order.tierDiscount)).toBe(10000);
    expect(Number(order.shippingFee)).toBe(32000);
    expect(Number(order.total)).toBe(222000);
  });

  it("đơn đạt ngưỡng miễn phí vận chuyển (sau giảm tier ≥ 299.000₫) có phí ship 0", async () => {
    const t = await createTestProduct({ price: 100000, stock: 10, weightGram: 200 });
    createdProductIds.push(t.productId);
    const phone = testPhone();
    createdPhones.push(phone);

    // 4 × 100.000 = 400.000 → tier 5% = 20.000 → còn 380.000 ≥ 299.000 → freeship
    const { order } = await createOrder(shippingInput(phone, { items: [{ variantId: t.variantId, quantity: 4 }] }));
    createdOrderIds.push(order.id);
    expect(Number(order.tierDiscount)).toBe(20000);
    expect(Number(order.shippingFee)).toBe(0);
    expect(Number(order.total)).toBe(380000);
  });
});

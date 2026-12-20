import type {
  Order,
  OrderStatus,
  Payment,
  PaymentMethod,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { summarizeCart } from "@/lib/cart";
import { generateOrderCode } from "@/lib/utils";
import { reserveStock, releaseReserved, finalizeSale, returnStock } from "@/lib/inventory";
import { consumeCouponAtomically, releaseCoupon } from "@/lib/coupons";
import { getPaymentSettings, getGeneralSettings } from "@/lib/settings";
import { getPaymentProvider, siteUrl } from "@/lib/payments";

type Tx = Prisma.TransactionClient;

export class OrderError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/* ─────────────────────────── Tạo đơn hàng ─────────────────────────── */

export interface CreateOrderInput {
  items: { variantId: string; quantity: number }[];
  couponCode?: string | null;
  shippingName: string;
  shippingPhone: string;
  shippingEmail?: string | null;
  shippingProvince: string;
  shippingProvinceCode?: string | null;
  shippingDistrict: string;
  shippingWard: string;
  shippingAddress: string;
  note?: string | null;
  paymentMethod: PaymentMethod;
}

export interface CreateOrderResult {
  order: Order;
  payment: Payment;
  checkoutUrl?: string;
  qrData?: string;
  isTest?: boolean;
  message?: string;
}

async function uniqueOrderCode(tx: Tx): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = generateOrderCode();
    const existing = await tx.order.findUnique({ where: { code }, select: { id: true } });
    if (!existing) return code;
  }
  return `${generateOrderCode()}${Date.now() % 100}`;
}

export async function createOrder(
  input: CreateOrderInput,
  userId?: string | null
): Promise<CreateOrderResult> {
  const paymentConfig = await getPaymentSettings();
  const general = await getGeneralSettings();

  // Kiểm tra phương thức thanh toán có được bật không
  const methodEnabled: Record<string, boolean> = {
    COD: paymentConfig.codEnabled,
    BANK_TRANSFER: paymentConfig.bankTransferEnabled,
    PAYOS: paymentConfig.payosEnabled,
    VNPAY: paymentConfig.vnpayEnabled,
    MOMO: paymentConfig.momoEnabled,
    ZALOPAY: paymentConfig.zalopayEnabled,
  };
  if (!methodEnabled[input.paymentMethod]) {
    throw new OrderError("Phương thức thanh toán này hiện chưa được kích hoạt", 422);
  }

  // Tính lại toàn bộ giá trị ở server – không tin giá frontend
  const summary = await summarizeCart({
    items: input.items,
    couponCode: input.couponCode,
    province: input.shippingProvince,
    userId,
    phone: input.shippingPhone,
  });

  if (summary.lines.length === 0) {
    throw new OrderError(
      summary.issues[0] || "Giỏ hàng trống hoặc sản phẩm đã hết hàng", 422
    );
  }
  if (summary.couponCode && !summary.couponValid) {
    throw new OrderError(summary.couponMessage || "Mã giảm giá không hợp lệ", 422);
  }
  if (input.paymentMethod === "COD" && paymentConfig.codMaxAmount > 0 && summary.total > paymentConfig.codMaxAmount) {
    throw new OrderError(
      `Đơn hàng COD chỉ áp dụng cho giá trị tối đa ${new Intl.NumberFormat("vi-VN").format(
        paymentConfig.codMaxAmount
      )}₫. Vui lòng chọn thanh toán chuyển khoản/trực tuyến.`,
      422
    );
  }

  // Đọc lại thông tin biến thể để snapshot giá nhập, ảnh, khối lượng
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: summary.lines.map((l) => l.variantId) } },
    include: { product: { select: { costPrice: true, slug: true, weightGram: true } } },
  });
  const variantMap = new Map(variants.map((v) => [v.id, v]));

  const isCod = input.paymentMethod === "COD";
  const expiryMinutes = paymentConfig.paymentExpiryMinutes || 30;
  const expiresAt = isCod ? null : new Date(Date.now() + expiryMinutes * 60_000);
  const totalWeight = summary.lines.reduce((s, l) => s + l.weightGram * l.quantity, 0);

  const result = await prisma.$transaction(async (tx) => {
    // 1. Khách hàng (Customer): gắn userId nếu đã đăng nhập, nếu không tìm theo SĐT
    let customerId: string | null = null;
    if (userId) {
      const existing = await tx.customer.findUnique({ where: { userId } });
      if (existing) {
        await tx.customer.update({
          where: { id: existing.id },
          data: {
            name: input.shippingName,
            phone: input.shippingPhone,
            email: input.shippingEmail || existing.email,
          },
        });
        customerId = existing.id;
      } else {
        const created = await tx.customer.create({
          data: {
            userId,
            name: input.shippingName,
            phone: input.shippingPhone,
            email: input.shippingEmail || null,
          },
        });
        customerId = created.id;
      }
    } else {
      const existing = await tx.customer.findFirst({
        where: { phone: input.shippingPhone },
        orderBy: { createdAt: "asc" },
      });
      if (existing) {
        customerId = existing.id;
      } else {
        const created = await tx.customer.create({
          data: {
            name: input.shippingName,
            phone: input.shippingPhone,
            email: input.shippingEmail || null,
          },
        });
        customerId = created.id;
      }
    }

    // 2. Tạo Order
    const code = await uniqueOrderCode(tx);
    const initialStatus: OrderStatus = isCod ? "PENDING_CONFIRMATION" : "PENDING_PAYMENT";

    const order = await tx.order.create({
      data: {
        code,
        userId: userId || null,
        customerId,
        status: initialStatus,
        paymentMethod: input.paymentMethod,
        paymentStatus: "UNPAID",
        subtotal: summary.subtotal,
        tierDiscount: summary.tierDiscount,
        couponDiscount: summary.couponDiscount,
        couponId: summary.couponValid ? summary.couponId : null,
        couponCode: summary.couponCode || null,
        shippingFee: summary.shippingFee,
        shippingDiscount: summary.shippingDiscount,
        total: summary.total,
        codAmount: isCod ? summary.total : null,
        shippingName: input.shippingName,
        shippingPhone: input.shippingPhone,
        shippingEmail: input.shippingEmail || null,
        shippingProvince: input.shippingProvince,
        shippingDistrict: input.shippingDistrict,
        shippingWard: input.shippingWard,
        shippingAddress: input.shippingAddress,
        note: input.note || null,
        expiresAt,
        items: {
          create: summary.lines.map((l) => {
            const v = variantMap.get(l.variantId);
            return {
              productId: l.productId,
              variantId: l.variantId,
              productName: l.productName,
              variantName: l.variantName,
              slug: v?.product.slug ?? l.productSlug,
              sku: l.sku,
              image: l.image,
              originalUnitPrice: l.originalUnitPrice,
              unitPrice: l.unitPrice,
              costPrice: v?.product.costPrice ?? null,
              quantity: l.quantity,
              lineTotal: l.lineTotal,
              weightGram: l.weightGram,
            };
          }),
        },
        statusLog: {
          create: {
            fromStatus: null,
            toStatus: initialStatus,
            note: isCod ? "Tạo đơn hàng COD" : "Tạo đơn hàng, chờ thanh toán",
            createdById: userId || null,
          },
        },
        shipping: {
          create: {
            provider: "manual",
            fee: summary.shippingFee,
            weightGram: totalWeight,
            status: "pending",
          },
        },
      },
      include: { items: true },
    });

    // 3. Giữ tồn kho cho từng dòng (atomic, chống bán vượt tồn)
    for (const item of order.items) {
      if (!item.variantId) throw new OrderError("Biến thể sản phẩm không hợp lệ", 422);
      const ok = await reserveStock(tx, item.variantId, item.quantity, order.id);
      if (!ok) {
        throw new OrderError(
          `"${item.productName} – ${item.variantName}" không đủ tồn kho. Vui lòng giảm số lượng hoặc chọn phân loại khác.`,
          409
        );
      }
    }

    // 4. Tiêu thụ lượt dùng mã giảm giá (atomic)
    if (summary.couponValid && summary.couponId) {
      const ok = await consumeCouponAtomically(tx, summary.couponId);
      if (!ok) throw new OrderError("Mã giảm giá đã hết lượt sử dụng", 409);
    }

    // 5. Tạo Payment
    const numericOrderCode = Math.floor(Date.now() / 1000) * 100 + Math.floor(Math.random() * 100);
    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        method: input.paymentMethod,
        status: isCod ? "UNPAID" : "PENDING",
        amount: summary.total,
        providerOrderId:
          input.paymentMethod === "PAYOS" ? String(numericOrderCode) : input.paymentMethod === "BANK_TRANSFER" ? order.code : null,
        transferContent: input.paymentMethod === "BANK_TRANSFER" ? order.code : null,
      },
    });

    await tx.customer.update({
      where: { id: customerId! },
      data: { orderCount: { increment: 1 } },
    });

    return { order, payment, numericOrderCode };
  });

  /* 6. Gọi Payment Adapter sau khi transaction commit (tránh giữ khóa DB khi gọi mạng) */
  const provider = getPaymentProvider(input.paymentMethod);
  const returnUrl = `${siteUrl()}/don-hang/${result.order.code}`;

  try {
    const createResult = await provider.createPayment({
      paymentId: result.payment.id,
      orderCode: result.order.code,
      numericOrderCode: result.numericOrderCode,
      amount: summary.total,
      description: `NEA ${result.order.code}`,
      items: summary.lines.map((l) => ({
        name: `${l.productName} - ${l.variantName}`,
        quantity: l.quantity,
        price: l.unitPrice,
      })),
      buyerName: input.shippingName,
      buyerPhone: input.shippingPhone,
      buyerEmail: input.shippingEmail,
      returnUrl,
      cancelUrl: returnUrl,
    });

    const updatedPayment = await prisma.payment.update({
      where: { id: result.payment.id },
      data: {
        status: createResult.status,
        checkoutUrl: createResult.checkoutUrl ?? null,
        qrData: createResult.qrData ?? null,
        transferContent: createResult.transferContent ?? result.payment.transferContent,
        bankInfo: (createResult.bankInfo as Prisma.InputJsonValue) ?? undefined,
        providerRef: createResult.providerRef ?? null,
        providerOrderId: createResult.providerOrderId ?? result.payment.providerOrderId,
        isTest: createResult.isTest ?? false,
      },
    });

    await prisma.paymentTransaction.create({
      data: {
        paymentId: result.payment.id,
        provider: input.paymentMethod,
        type: "CREATE",
        amount: summary.total,
        status: createResult.status,
        note: createResult.message ?? null,
      },
    });

    return {
      order: result.order,
      payment: updatedPayment,
      checkoutUrl: createResult.checkoutUrl,
      qrData: createResult.qrData,
      isTest: createResult.isTest,
      message: createResult.message,
    };
  } catch (err) {
    const message = (err as Error).message || "Không tạo được giao dịch thanh toán";
    // Tạo link thất bại → hủy đơn và hoàn kho/mã giảm giá
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: result.payment.id },
        data: { status: "FAILED" },
      });
      await tx.paymentTransaction.create({
        data: {
          paymentId: result.payment.id,
          provider: input.paymentMethod,
          type: "FAILED",
          amount: summary.total,
          status: "FAILED",
          note: message.slice(0, 500),
        },
      });
      await releaseOrderStockAndCoupon(tx, result.order.id, "Tạo giao dịch thanh toán thất bại");
      await tx.order.update({
        where: { id: result.order.id },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: "Không tạo được giao dịch thanh toán",
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: result.order.id,
          fromStatus: "PENDING_PAYMENT",
          toStatus: "CANCELLED",
          note: "Hủy tự động do không tạo được giao dịch thanh toán",
        },
      });
    });
    throw new OrderError(message, 502);
  }
}

/* ─────────────────────────── Helper kho/mã giảm giá ─────────────────────────── */

async function releaseOrderStockAndCoupon(tx: Tx, orderId: string, note: string) {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  for (const item of items) {
    if (item.variantId) {
      await releaseReserved(tx, item.variantId, item.quantity, orderId, note);
    }
  }
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { couponId: true } });
  if (order?.couponId) await releaseCoupon(tx, order.couponId);
}

/** Xác định các item đã được trừ kho thực (SALE) hay mới chỉ giữ chỗ (RESERVE) */
async function hasFinalizedStock(tx: Tx, orderId: string): Promise<boolean> {
  const saleTxn = await tx.inventoryTransaction.findFirst({
    where: { orderId, type: "SALE" },
    select: { id: true },
  });
  return !!saleTxn;
}

/** Hoàn kho khi hủy đơn: trước giao → nhả giữ chỗ; sau giao → nhập lại kho */
async function restoreOrderStock(tx: Tx, orderId: string, note: string, alsoDecrementSold: boolean) {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  const finalized = await hasFinalizedStock(tx, orderId);
  for (const item of items) {
    if (!item.variantId) continue;
    if (finalized) {
      await returnStock(tx, item.variantId, item.quantity, orderId, note);
      if (alsoDecrementSold && item.productId) {
        await tx.product.updateMany({
          where: { id: item.productId, soldCount: { gte: item.quantity } },
          data: { soldCount: { decrement: item.quantity } },
        });
      }
    } else {
      await releaseReserved(tx, item.variantId, item.quantity, orderId, note);
    }
  }
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { couponId: true } });
  if (order?.couponId) await releaseCoupon(tx, order.couponId);
}

/* ─────────────────────────── Hủy đơn hàng ─────────────────────────── */

const CUSTOMER_CANCELLABLE: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
];
const STAFF_CANCELLABLE: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "PACKING",
];

export async function cancelOrder(
  orderId: string,
  opts: { reason?: string; byCustomer?: boolean; actorId?: string } = {}
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { payment: true, customer: true },
    });
    if (!order) throw new OrderError("Không tìm thấy đơn hàng", 404);
    if (order.status === "CANCELLED") throw new OrderError("Đơn hàng đã được hủy trước đó", 409);
    if (order.status === "RETURNED" || order.status === "REFUNDED") {
      throw new OrderError("Không thể hủy đơn hàng ở trạng thái hoàn hàng/hoàn tiền", 409);
    }

    const allowed = opts.byCustomer ? CUSTOMER_CANCELLABLE : STAFF_CANCELLABLE;
    if (!allowed.includes(order.status)) {
      throw new OrderError(
        "Đơn hàng đang được đóng gói hoặc giao hàng, không thể hủy. Vui lòng liên hệ hotline để được hỗ trợ.",
        409
      );
    }

    await restoreOrderStock(
      tx,
      order.id,
      opts.byCustomer ? "Khách hủy đơn – hoàn tồn kho" : "Nhân viên hủy đơn – hoàn tồn kho",
      false
    );

    const wasPaid = order.paymentStatus === "PAID";

    if (order.payment) {
      const newPayStatus = wasPaid ? "REFUNDED" : order.payment.status === "PENDING" ? "FAILED" : order.payment.status;
      await tx.payment.update({
        where: { id: order.payment.id },
        data: { status: newPayStatus },
      });
      await tx.paymentTransaction.create({
        data: {
          paymentId: order.payment.id,
          provider: order.paymentMethod,
          type: wasPaid ? "REFUND" : "FAILED",
          amount: order.payment.amount,
          status: newPayStatus,
          note: opts.reason || "Hủy đơn hàng",
        },
      });
    }

    if (wasPaid && order.customerId) {
      await tx.customer.update({
        where: { id: order.customerId },
        data: { totalSpent: { decrement: order.total } },
      });
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: opts.reason || (opts.byCustomer ? "Khách hàng hủy đơn" : "Cửa hàng hủy đơn"),
        paymentStatus: wasPaid ? "REFUNDED" : order.paymentStatus,
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "CANCELLED",
        note: opts.reason || null,
        createdById: opts.actorId || null,
      },
    });

    if (order.customerId) {
      await tx.customer.updateMany({
        where: { id: order.customerId, orderCount: { gte: 1 } },
        data: { orderCount: { decrement: 1 } },
      });
    }

    return updated;
  });
}

/* ─────────────────────────── Cập nhật trạng thái đơn ─────────────────────────── */

export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["PENDING_CONFIRMATION", "CANCELLED"],
  PENDING_CONFIRMATION: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PACKING", "CANCELLED"],
  PACKING: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DELIVERED", "RETURNED", "CANCELLED"],
  DELIVERED: ["COMPLETED", "RETURNED"],
  COMPLETED: ["RETURNED", "REFUNDED"],
  CANCELLED: ["REFUNDED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};

export interface UpdateStatusOptions {
  note?: string;
  trackingCode?: string;
  shippingProvider?: string;
  cancelReason?: string;
  actorId?: string;
}

export async function updateOrderStatus(
  orderId: string,
  toStatus: OrderStatus,
  opts: UpdateStatusOptions = {}
) {
  if (toStatus === "CANCELLED") {
    return cancelOrder(orderId, {
      reason: opts.cancelReason || opts.note || "Cửa hàng hủy đơn",
      actorId: opts.actorId,
    });
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true, payment: true, shipping: true },
    });
    if (!order) throw new OrderError("Không tìm thấy đơn hàng", 404);
    if (order.status === toStatus) {
      throw new OrderError("Đơn hàng đã ở trạng thái này", 409);
    }
    if (!ALLOWED_TRANSITIONS[order.status].includes(toStatus)) {
      throw new OrderError(
        `Không thể chuyển đơn hàng từ "${order.status}" sang "${toStatus}"`,
        409
      );
    }

    const now = new Date();
    const data: Prisma.OrderUpdateInput = { status: toStatus };

    let paymentStatus = order.paymentStatus;

    switch (toStatus) {
      case "PENDING_CONFIRMATION": {
        // Chỉ hợp lệ khi đã thanh toán
        if (paymentStatus !== "PAID") {
          throw new OrderError("Cần xác nhận thanh toán trước khi chuyển sang chờ xác nhận", 422);
        }
        break;
      }
      case "CONFIRMED": {
        data.confirmedAt = now;
        break;
      }
      case "SHIPPING": {
        if (order.paymentMethod === "COD" && order.paymentStatus !== "PAID") {
          // COD vẫn thu khi giao – không thay đổi paymentStatus
        } else if (["PENDING_PAYMENT"].includes(order.status) && paymentStatus !== "PAID") {
          throw new OrderError("Đơn hàng chưa thanh toán, không thể giao", 422);
        }
        if (opts.trackingCode) data.trackingCode = opts.trackingCode;
        if (opts.shippingProvider) data.shippingProvider = opts.shippingProvider;
        if (order.shipping) {
          await tx.shipping.update({
            where: { orderId: order.id },
            data: {
              status: "shipping",
              shippedAt: now,
              trackingCode: opts.trackingCode || order.shipping.trackingCode,
              ...(opts.shippingProvider ? { provider: opts.shippingProvider } : {}),
            },
          });
        }
        break;
      }
      case "DELIVERED": {
        // Chuyển hàng từ "giữ chỗ" sang "bán thật"
        for (const item of order.items) {
          if (!item.variantId) continue;
          const ok = await finalizeSale(
            tx,
            item.variantId,
            item.quantity,
            order.id,
            `Xuất kho bán – đơn ${order.code} giao thành công`
          );
          if (!ok) {
            throw new OrderError(
              `Tồn kho của "${item.productName} – ${item.variantName}" không đủ để hoàn tất giao hàng`,
              409
            );
          }
          if (item.productId) {
            await tx.product.update({
              where: { id: item.productId },
              data: { soldCount: { increment: item.quantity } },
            });
          }
        }

        // COD: xác nhận đã thu tiền khi giao
        if (order.paymentMethod === "COD" && order.payment && order.paymentStatus !== "PAID") {
          paymentStatus = "PAID";
          data.paymentStatus = "PAID";
          data.paidAt = now;
          await tx.payment.update({
            where: { id: order.payment.id },
            data: { status: "PAID", paidAmount: order.payment.amount, confirmedById: opts.actorId || null, confirmedAt: now },
          });
          await tx.paymentTransaction.create({
            data: {
              paymentId: order.payment.id,
              provider: "COD",
              type: "MANUAL_CONFIRM",
              amount: order.payment.amount,
              status: "PAID",
              note: "Thu tiền COD khi giao hàng thành công",
            },
          });
          if (order.customerId) {
            await tx.customer.update({
              where: { id: order.customerId },
              data: { totalSpent: { increment: order.total } },
            });
          }
        }
        if (order.shipping) {
          await tx.shipping.update({
            where: { orderId: order.id },
            data: { status: "delivered", deliveredAt: now },
          });
        }
        break;
      }
      case "COMPLETED": {
        data.completedAt = now;
        data.paymentStatus = "PAID";
        if (order.payment && order.payment.status !== "PAID") {
          await tx.payment.update({
            where: { id: order.payment.id },
            data: { status: "PAID", paidAmount: order.payment.amount, confirmedAt: now },
          });
        }
        break;
      }
      case "RETURNED": {
        // Hoàn hàng: nhập lại kho (nếu đã trừ kho thực) hoặc nhả giữ chỗ (nếu đang giao)
        await restoreOrderStock(tx, order.id, `Hoàn hàng – đơn ${order.code}`, true);
        data.paymentStatus = "REFUNDED";
        paymentStatus = "REFUNDED";
        if (order.payment) {
          await tx.payment.update({ where: { id: order.payment.id }, data: { status: "REFUNDED" } });
          await tx.paymentTransaction.create({
            data: {
              paymentId: order.payment.id,
              provider: order.paymentMethod,
              type: "REFUND",
              amount: order.payment.amount,
              status: "REFUNDED",
              note: "Hoàn hàng – hoàn tiền cho khách",
            },
          });
        }
        if (order.customerId) {
          const dec = order.total;
          await tx.customer.update({
            where: { id: order.customerId },
            data: { totalSpent: { decrement: dec } },
          }).catch(() => undefined);
        }
        break;
      }
      case "REFUNDED": {
        data.paymentStatus = "REFUNDED";
        paymentStatus = "REFUNDED";
        if (order.payment) {
          await tx.payment.update({ where: { id: order.payment.id }, data: { status: "REFUNDED" } });
          await tx.paymentTransaction.create({
            data: {
              paymentId: order.payment.id,
              provider: order.paymentMethod,
              type: "REFUND",
              amount: order.payment.amount,
              status: "REFUNDED",
              note: opts.note || "Xác nhận hoàn tiền",
            },
          });
        }
        break;
      }
      default:
        break;
    }

    if (opts.trackingCode && toStatus !== "SHIPPING") {
      data.trackingCode = opts.trackingCode;
    }
    if (opts.shippingProvider && toStatus !== "SHIPPING") {
      data.shippingProvider = opts.shippingProvider;
    }

    const updated = await tx.order.update({ where: { id: order.id }, data });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus,
        note: opts.note || null,
        createdById: opts.actorId || null,
      },
    });

    return { ...updated, paymentStatus };
  });
}

/* ─────────────────────────── Xác nhận thanh toán thủ công ─────────────────────────── */

export async function confirmPayment(
  orderId: string,
  opts: { actorId?: string; note?: string; amount?: number } = {}
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });
    if (!order) throw new OrderError("Không tìm thấy đơn hàng", 404);
    if (!order.payment) throw new OrderError("Đơn hàng chưa có bản ghi thanh toán", 404);

    const payment = order.payment;
    if (payment.status === "PAID") {
      return { order, payment, alreadyPaid: true };
    }
    if (order.status === "CANCELLED" || order.status === "REFUNDED") {
      throw new OrderError("Đơn hàng đã hủy/hoàn tiền, không thể xác nhận thanh toán", 409);
    }

    const now = new Date();
    const paidAmount = opts.amount ?? Number(payment.amount);

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        paidAmount,
        confirmedById: opts.actorId || null,
        confirmedAt: now,
      },
    });

    await tx.paymentTransaction.create({
      data: {
        paymentId: payment.id,
        provider: payment.method,
        type: "MANUAL_CONFIRM",
        amount: paidAmount,
        status: "PAID",
        note: opts.note || "Quản trị viên xác nhận thanh toán",
      },
    });

    const orderData: Prisma.OrderUpdateInput = {
      paymentStatus: "PAID",
      paidAt: now,
    };
    let newStatus = order.status;
    if (order.status === "PENDING_PAYMENT") {
      newStatus = "PENDING_CONFIRMATION";
      orderData.status = newStatus;
    }

    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: orderData,
    });

    if (order.status === "PENDING_PAYMENT") {
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: newStatus,
          note: "Đã xác nhận thanh toán",
          createdById: opts.actorId || null,
        },
      });
    }

    if (order.customerId) {
      await tx.customer.update({
        where: { id: order.customerId },
        data: { totalSpent: { increment: order.total } },
      });
    }

    return { order: updatedOrder, payment: updatedPayment, alreadyPaid: false };
  });
}

/** Đánh dấu thanh toán thất bại (ví dụ khi webhook báo lỗi giao dịch) */
export async function markPaymentFailed(
  orderId: string,
  opts: { note?: string; providerTxnId?: string; provider?: string } = {}
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { payment: true } });
    if (!order?.payment) throw new OrderError("Không tìm thấy thanh toán", 404);
    if (order.payment.status === "PAID") return order.payment; // không ghi đè giao dịch đã thành công

    await tx.payment.update({
      where: { id: order.payment.id },
      data: { status: "FAILED" },
    });
    await tx.paymentTransaction.create({
      data: {
        paymentId: order.payment.id,
        provider: opts.provider || order.payment.method,
        providerTxnId: opts.providerTxnId || null,
        type: "FAILED",
        amount: order.payment.amount,
        status: "FAILED",
        note: opts.note || "Thanh toán thất bại",
      },
    });
    return { ...order.payment, status: "FAILED" as const };
  });
}

/* ─────────────────────────── Hết hạn thanh toán ─────────────────────────── */

/** Hủy các đơn chờ thanh toán quá hạn và nhả tồn kho. Trả về số đơn đã xử lý. */
export async function expirePendingOrders(): Promise<number> {
  const now = new Date();
  const expired = await prisma.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      paymentStatus: { in: ["UNPAID", "PENDING"] },
      expiresAt: { lt: now },
    },
    select: { id: true },
    take: 100,
  });

  let count = 0;
  for (const o of expired) {
    try {
      await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { id: o.id }, include: { payment: true } });
        if (!order || order.status !== "PENDING_PAYMENT") return;
        await restoreOrderStock(tx, order.id, "Hủy đơn do hết hạn thanh toán", false);
        if (order.payment) {
          await tx.payment.update({ where: { id: order.payment.id }, data: { status: "EXPIRED" } });
          await tx.paymentTransaction.create({
            data: {
              paymentId: order.payment.id,
              provider: order.paymentMethod,
              type: "EXPIRED",
              amount: order.payment.amount,
              status: "EXPIRED",
              note: "Hết hạn thanh toán",
            },
          });
        }
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED",
            cancelledAt: new Date(),
            cancelReason: "Hết hạn thanh toán",
            paymentStatus: "EXPIRED",
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: "PENDING_PAYMENT",
            toStatus: "CANCELLED",
            note: "Hủy tự động do hết hạn thanh toán",
          },
        });
        if (order.customerId) {
          await tx.customer.updateMany({
            where: { id: order.customerId, orderCount: { gte: 1 } },
            data: { orderCount: { decrement: 1 } },
          });
        }
      });
      count++;
    } catch (err) {
      console.error("[expirePendingOrders] Lỗi xử lý đơn", o.id, (err as Error).message);
    }
  }
  return count;
}

/* ─────────────────────────── Tra cứu đơn hàng ─────────────────────────── */

export async function findOrderForLookup(orderCode: string, phone: string) {
  const code = orderCode.trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      items: true,
      payment: { select: { method: true, status: true, qrData: true, bankInfo: true, transferContent: true, checkoutUrl: true, isTest: true } },
      statusLog: { orderBy: { createdAt: "asc" } },
      shipping: true,
    },
  });
  if (!order) return null;
  // So khớp số điện thoại (chuẩn hóa bỏ khoảng trắng)
  const norm = (s: string) => s.replace(/\s+/g, "");
  if (norm(order.shippingPhone) !== norm(phone)) return null;
  return order;
}

import { z } from "zod";

const phoneRegex = /^(0|\+84)(\d{9,10})$/;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(100),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(80),
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  phone: z.string().trim().regex(phoneRegex, "Số điện thoại không hợp lệ").optional().or(z.literal("")),
  password: z
    .string()
    .min(8, "Mật khẩu tối thiểu 8 ký tự")
    .max(100)
    .regex(/[A-Za-z]/, "Mật khẩu cần có chữ")
    .regex(/\d/, "Mật khẩu cần có số"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại"),
  newPassword: z
    .string()
    .min(8, "Mật khẩu mới tối thiểu 8 ký tự")
    .max(100)
    .regex(/[A-Za-z]/, "Mật khẩu cần có chữ")
    .regex(/\d/, "Mật khẩu cần có số"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: z
    .string()
    .min(8, "Mật khẩu tối thiểu 8 ký tự")
    .regex(/[A-Za-z]/, "Mật khẩu cần có chữ")
    .regex(/\d/, "Mật khẩu cần có số"),
});

export const cartItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
});

export const cartUpdateSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(0).max(999),
});

export const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1, "Giỏ hàng trống").max(100),
  couponCode: z.string().trim().max(40).optional().or(z.literal("")),
  shippingName: z.string().trim().min(2, "Nhập họ tên người nhận").max(80),
  shippingPhone: z.string().trim().regex(phoneRegex, "Số điện thoại không hợp lệ"),
  shippingEmail: z.string().trim().toLowerCase().email("Email không hợp lệ").optional().or(z.literal("")),
  shippingProvince: z.string().trim().min(1, "Chọn tỉnh/thành").max(100),
  shippingProvinceCode: z.string().trim().max(10).optional().or(z.literal("")),
  shippingDistrict: z.string().trim().min(1, "Chọn quận/huyện").max(100),
  shippingWard: z.string().trim().min(1, "Chọn phường/xã").max(100),
  shippingAddress: z.string().trim().min(3, "Nhập địa chỉ cụ thể").max(200),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  paymentMethod: z.enum(["COD", "BANK_TRANSFER", "PAYOS", "VNPAY", "MOMO", "ZALOPAY"]),
  cartToken: z.string().max(100).optional(),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  content: z.string().trim().min(5, "Nội dung đánh giá tối thiểu 5 ký tự").max(2000),
  customerName: z.string().trim().min(2).max(80).optional(),
});

export const couponValidateSchema = z.object({
  code: z.string().trim().min(1).max(40),
  items: z.array(cartItemSchema).min(1).max(100),
});

export const bankProofSchema = z.object({
  orderCode: z.string().trim().min(4).max(40),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
});

export const orderLookupSchema = z.object({
  orderCode: z.string().trim().min(4, "Nhập mã đơn hàng").max(40),
  phone: z.string().trim().regex(phoneRegex, "Số điện thoại không hợp lệ"),
});

// ─────────── Admin schemas ───────────

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/, "Slug chỉ gồm chữ thường, số, gạch ngang"),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  image: z.string().trim().max(500).optional().or(z.literal("")),
  parentId: z.string().nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  seoTitle: z.string().trim().max(160).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(300).optional().or(z.literal("")),
});

export const variantInputSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(2).max(60),
  name: z.string().trim().min(1).max(120),
  color: z.string().trim().max(40).optional().or(z.literal("")),
  size: z.string().trim().max(40).optional().or(z.literal("")),
  pattern: z.string().trim().max(40).optional().or(z.literal("")),
  price: z.number().min(0),
  originalPrice: z.number().min(0).nullable().optional(),
  salePrice: z.number().min(0).nullable().optional(),
  image: z.string().max(500).optional().or(z.literal("")),
  stock: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(3, "Tên sản phẩm tối thiểu 3 ký tự").max(200),
  slug: z.string().trim().min(2).max(200).regex(/^[a-z0-9-]+$/, "Slug không hợp lệ"),
  sku: z.string().trim().min(2).max(60),
  categoryId: z.string().min(1, "Chọn danh mục"),
  brandId: z.string().nullable().optional(),
  shortDescription: z.string().trim().max(500).optional().or(z.literal("")),
  description: z.string().trim().max(20000).optional().or(z.literal("")),
  price: z.number().min(0),
  originalPrice: z.number().min(0).nullable().optional(),
  salePrice: z.number().min(0).nullable().optional(),
  costPrice: z.number().min(0).nullable().optional(),
  status: z.enum(["DRAFT", "SCHEDULED", "ACTIVE", "OUT_OF_STOCK", "DISCONTINUED"]).optional(),
  isFeatured: z.boolean().optional(),
  weightGram: z.number().int().min(0).max(100000).optional(),
  lengthCm: z.number().min(0).max(500).nullable().optional(),
  widthCm: z.number().min(0).max(500).nullable().optional(),
  heightCm: z.number().min(0).max(500).nullable().optional(),
  seoTitle: z.string().trim().max(200).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(400).optional().or(z.literal("")),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
  publishedAt: z.string().datetime().nullable().optional().or(z.literal("")),
  variants: z.array(variantInputSchema).min(1, "Cần ít nhất 1 biến thể").max(50),
  images: z
    .array(
      z.object({
        id: z.string().optional(),
        url: z.string().min(1),
        thumbUrl: z.string().optional(),
        smUrl: z.string().optional(),
        mdUrl: z.string().optional(),
        lgUrl: z.string().optional(),
        alt: z.string().max(200).optional(),
        width: z.number().int().optional(),
        height: z.number().int().optional(),
        sizeBytes: z.number().int().optional(),
        lqip: z.string().optional(),
        sortOrder: z.number().int().optional(),
        isPrimary: z.boolean().optional(),
        variantId: z.string().nullable().optional(),
      })
    )
    .optional(),
  videos: z
    .array(
      z.object({
        id: z.string().optional(),
        url: z.string().min(1),
        thumbnailUrl: z.string().optional(),
        title: z.string().max(200).optional(),
        sortOrder: z.number().int().optional(),
        sizeBytes: z.number().int().optional(),
      })
    )
    .optional(),
  relatedIds: z.array(z.string()).max(20).optional(),
});

export const couponInputSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(40).regex(/^[A-Z0-9_-]+$/, "Mã chỉ gồm chữ, số, _ -"),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]),
  value: z.number().min(0),
  minOrderValue: z.number().min(0).nullable().optional(),
  maxDiscount: z.number().min(0).nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  perCustomerLimit: z.number().int().min(1).nullable().optional(),
  appliesTo: z.enum(["ALL", "PRODUCTS", "CATEGORIES"]).optional(),
  productIds: z.array(z.string()).optional(),
  categoryIds: z.array(z.string()).optional(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const promotionInputSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(150).regex(/^[a-z0-9-]+$/, "Slug không hợp lệ"),
  type: z.enum(["PRODUCT", "CATEGORY", "COMBO", "BULK", "GIFT"]),
  description: z.string().max(3000).optional().or(z.literal("")),
  discountPercent: z.number().min(0).max(100).nullable().optional(),
  discountAmount: z.number().min(0).nullable().optional(),
  minOrderValue: z.number().min(0).nullable().optional(),
  minQuantity: z.number().int().min(1).nullable().optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  image: z.string().max(500).optional().or(z.literal("")),
  productIds: z.array(z.string()).optional(),
  categoryIds: z.array(z.string()).optional(),
  giftProductId: z.string().nullable().optional(),
  tiers: z
    .array(
      z.object({
        name: z.string().max(80).optional(),
        minQty: z.number().int().min(1),
        maxQty: z.number().int().min(1).nullable().optional(),
        discountPercent: z.number().min(0).max(100),
      })
    )
    .optional(),
});

export const tierInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  minQty: z.number().int().min(1),
  maxQty: z.number().int().min(1).nullable().optional(),
  discountPercent: z.number().min(0).max(100),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const inventoryAdjustSchema = z.object({
  variantId: z.string().min(1),
  type: z.enum(["IMPORT", "EXPORT", "ADJUST", "STOCKTAKE"]),
  quantity: z.number().int(),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum([
    "PENDING_PAYMENT",
    "PENDING_CONFIRMATION",
    "CONFIRMED",
    "PACKING",
    "SHIPPING",
    "DELIVERED",
    "COMPLETED",
    "CANCELLED",
    "RETURNED",
    "REFUNDED",
  ]),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  trackingCode: z.string().trim().max(80).optional().or(z.literal("")),
  shippingProvider: z.string().trim().max(60).optional().or(z.literal("")),
  cancelReason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const bannerInputSchema = z.object({
  title: z.string().trim().min(1).max(150),
  subtitle: z.string().trim().max(300).optional().or(z.literal("")),
  imageUrl: z.string().min(1).max(500),
  linkUrl: z.string().max(500).optional().or(z.literal("")),
  position: z.enum(["HOME_HERO", "HOME_MIDDLE", "HOME_BOTTOM", "CATEGORY"]).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

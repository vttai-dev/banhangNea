import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail, getClientIp, ok, readJson, requireStaff } from "@/lib/api";
import { PERMISSIONS } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";
import {
  DEFAULT_BANK,
  DEFAULT_GENERAL,
  DEFAULT_PAGES,
  DEFAULT_PAYMENT,
  DEFAULT_SHIPPING,
  DEFAULT_STORE,
  getBankSettings,
  getGeneralSettings,
  getPageContent,
  getPaymentSettings,
  getShippingSettings,
  getStoreSettings,
  setSetting,
} from "@/lib/settings";

/** GET /api/admin/settings – toàn bộ cài đặt giao diện/hệ thống */
export async function GET() {
  const { response } = await requireStaff(PERMISSIONS.SETTINGS_MANAGE);
  if (response) return response;

  const [store, bank, shipping, payment, general] = await Promise.all([
    getStoreSettings(),
    getBankSettings(),
    getShippingSettings(),
    getPaymentSettings(),
    getGeneralSettings(),
  ]);

  const pages: Record<string, { title: string; content: string }> = {};
  for (const slug of Object.keys(DEFAULT_PAGES)) {
    pages[slug] = await getPageContent(slug);
  }

  const rows = await prisma.setting.findMany({ where: { group: "pages" }, select: { key: true, value: true } });
  for (const row of rows) {
    const slug = row.key.replace(/^page\./, "");
    const v = row.value as { title?: string; content?: string } | null;
    if (v && typeof v === "object") {
      pages[slug] = { title: v.title || pages[slug]?.title || slug, content: v.content || "" };
    }
  }

  // Cấu hình cổng thanh toán: chỉ trả về trạng thái đã cấu hình, KHÔNG trả key
  const providers = [
    { id: "PAYOS", label: "payOS", configured: !!(process.env.PAYOS_CLIENT_ID && process.env.PAYOS_API_KEY && process.env.PAYOS_CHECKSUM_KEY) },
    { id: "VNPAY", label: "VNPay", configured: !!(process.env.VNPAY_TMN_CODE && process.env.VNPAY_HASH_SECRET) },
    { id: "MOMO", label: "MoMo", configured: !!(process.env.MOMO_PARTNER_CODE && process.env.MOMO_ACCESS_KEY && process.env.MOMO_SECRET_KEY) },
    { id: "ZALOPAY", label: "ZaloPay", configured: !!(process.env.ZALOPAY_APP_ID && process.env.ZALOPAY_KEY1 && process.env.ZALOPAY_KEY2) },
  ];

  return ok({
    store,
    bank,
    shipping,
    payment,
    general,
    pages,
    paymentProviders: providers,
    paymentTestMode: process.env.PAYMENT_TEST_MODE === "true" && process.env.NODE_ENV !== "production",
  });
}

const storeSchema = z.object({
  name: z.string().trim().min(1).max(100),
  tagline: z.string().max(200).optional(),
  logo: z.string().max(500).optional(),
  favicon: z.string().max(500).optional(),
  primaryColor: z.string().max(20).optional(),
  accentColor: z.string().max(20).optional(),
  hotline: z.string().max(40).optional(),
  email: z.string().max(100).optional(),
  address: z.string().max(200).optional(),
  workingHours: z.string().max(100).optional(),
  facebook: z.string().max(300).optional(),
  tiktok: z.string().max(300).optional(),
  shopee: z.string().max(300).optional(),
  zalo: z.string().max(300).optional(),
  announcement: z.string().max(300).optional(),
  footerText: z.string().max(500).optional(),
  aboutContent: z.string().max(5000).optional(),
  featuredCategorySlugs: z.array(z.string()).max(12).optional(),
  featuredProductSlugs: z.array(z.string()).max(12).optional(),
}).partial().extend({ name: z.string().trim().min(1).max(100) });

const bankSchema = z.object({
  bankCode: z.string().max(20).optional(),
  bankName: z.string().max(100).optional(),
  accountNumber: z.string().max(40).optional(),
  accountName: z.string().max(100).optional(),
  vietqrEnabled: z.boolean().optional(),
});

const shippingSchema = z.object({
  defaultFee: z.number().min(0).optional(),
  freeShipEnabled: z.boolean().optional(),
  freeShipThreshold: z.number().min(0).optional(),
  per500gFee: z.number().min(0).optional(),
  baseWeightGram: z.number().min(0).optional(),
  estimatedDelivery: z.string().max(100).optional(),
  returnPolicyDays: z.number().min(0).max(365).optional(),
  regionFees: z
    .array(z.object({ label: z.string().max(100), keywords: z.array(z.string().max(50)), fee: z.number().min(0) }))
    .optional(),
});

const paymentSchema = z.object({
  codEnabled: z.boolean().optional(),
  codMaxAmount: z.number().min(0).optional(),
  bankTransferEnabled: z.boolean().optional(),
  payosEnabled: z.boolean().optional(),
  vnpayEnabled: z.boolean().optional(),
  momoEnabled: z.boolean().optional(),
  zalopayEnabled: z.boolean().optional(),
  paymentExpiryMinutes: z.number().int().min(5).max(1440).optional(),
  testModeNotice: z.string().max(300).optional(),
});

const generalSchema = z.object({
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
  maxImageMb: z.number().min(0.1).max(10).optional(),
  maxVideoMb: z.number().min(1).max(500).optional(),
  itemsPerPage: z.number().int().min(4).max(48).optional(),
  storeOpen: z.boolean().optional(),
  maintenanceMessage: z.string().max(300).optional(),
});

const pagesSchema = z.record(
  z.string().regex(/^[a-z0-9-]+$/),
  z.object({ title: z.string().max(200), content: z.string().max(50000) })
);

const putSchema = z.object({
  section: z.enum(["store", "bank", "shipping", "payment", "general", "pages"]),
  data: z.unknown(),
});

/** PUT /api/admin/settings { section, data } */
export async function PUT(req: Request) {
  const { session, response } = await requireStaff(PERMISSIONS.SETTINGS_MANAGE);
  if (response) return response;

  const body = await readJson(req);
  const outer = putSchema.safeParse(body);
  if (!outer.success) return fail("Dữ liệu cài đặt không hợp lệ", 422);
  const { section, data } = outer.data;

  const schemas = {
    store: storeSchema,
    bank: bankSchema,
    shipping: shippingSchema,
    payment: paymentSchema,
    general: generalSchema,
  };

  try {
    if (section === "pages") {
      const parsed = pagesSchema.safeParse(data);
      if (!parsed.success) return fail("Nội dung trang không hợp lệ", 422);
      for (const [slug, page] of Object.entries(parsed.data)) {
        await setSetting(`page.${slug}`, page, "pages");
      }
    } else {
      const parsed = schemas[section].safeParse(data);
      if (!parsed.success) {
        return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", 422);
      }
      const groupMap: Record<string, string> = {
        store: "appearance",
        bank: "payment",
        shipping: "shipping",
        payment: "payment",
        general: "system",
      };
      // Gộp với cấu hình hiện tại để không mất field không gửi lên
      const current =
        section === "store"
          ? await getStoreSettings()
          : section === "bank"
            ? await getBankSettings()
            : section === "shipping"
              ? await getShippingSettings()
              : section === "payment"
                ? await getPaymentSettings()
                : await getGeneralSettings();
      const merged = { ...current, ...(parsed.data as object) };
      await setSetting(section, merged, groupMap[section]);
    }
  } catch (err) {
    console.error("[api/admin/settings PUT]", (err as Error).message);
    return fail("Không lưu được cài đặt", 500);
  }

  await writeAuditLog({
    userId: session!.user.id,
    action: "settings.update",
    entity: "Setting",
    entityId: section,
    detail: { section },
    ip: getClientIp(req),
  });

  return ok({ message: "Đã lưu cài đặt" });
}

/* Giữ import để tránh cảnh báo unused khi refactor */
void [DEFAULT_STORE, DEFAULT_BANK, DEFAULT_SHIPPING, DEFAULT_PAYMENT, DEFAULT_GENERAL];

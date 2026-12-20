import { prisma } from "@/lib/db";

/* ─────────── Kiểu dữ liệu cài đặt ─────────── */

export interface StoreSettings {
  name: string;
  tagline: string;
  logo: string;
  favicon: string;
  primaryColor: string;
  accentColor: string;
  hotline: string;
  email: string;
  address: string;
  workingHours: string;
  facebook: string;
  tiktok: string;
  shopee: string;
  zalo: string;
  announcement: string;
  footerText: string;
  aboutContent: string;
  featuredCategorySlugs: string[];
  featuredProductSlugs: string[];
}

export interface BankSettings {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  vietqrEnabled: boolean;
}

export interface ShippingSettings {
  defaultFee: number;
  freeShipEnabled: boolean;
  freeShipThreshold: number;
  per500gFee: number;
  baseWeightGram: number;
  regionFees: { keywords: string[]; fee: number; label: string }[];
  estimatedDelivery: string;
  returnPolicyDays: number;
}

export interface PaymentSettings {
  codEnabled: boolean;
  codMaxAmount: number;
  bankTransferEnabled: boolean;
  payosEnabled: boolean;
  vnpayEnabled: boolean;
  momoEnabled: boolean;
  zalopayEnabled: boolean;
  paymentExpiryMinutes: number;
  testModeNotice: string;
}

export interface GeneralSettings {
  lowStockThreshold: number;
  maxImageMb: number;
  maxVideoMb: number;
  itemsPerPage: number;
  storeOpen: boolean;
  maintenanceMessage: string;
}

export const DEFAULT_STORE: StoreSettings = {
  name: "NEA Stationery",
  tagline: "Văn phòng phẩm tối giản cho ngày làm việc dịu dàng hơn",
  logo: "",
  favicon: "",
  primaryColor: "#A98B6F",
  accentColor: "#EADBC2",
  hotline: "0900 000 000",
  email: "hello@neastationery.vn",
  address: "123 Đường Sách, Quận 1, TP. Hồ Chí Minh",
  workingHours: "Thứ 2 – Thứ 7: 8:30 – 20:00",
  facebook: "https://facebook.com/neastationery",
  tiktok: "https://tiktok.com/@neastationery",
  shopee: "https://shopee.vn/neastationery",
  zalo: "https://zalo.me/0900000000",
  announcement: "Miễn phí vận chuyển cho đơn hàng từ 299.000₫ 🎀",
  footerText:
    "NEA Stationery – văn phòng phẩm, dụng cụ học tập, bút viết, sổ tay và phụ kiện theo phong cách tối giản Hàn Quốc.",
  aboutContent:
    "NEA Stationery ra đời với mong muốn mang đến những món đồ văn phòng phẩm tối giản, tinh tế và dễ thương cho học sinh, sinh viên và dân công sở. Mỗi sản phẩm đều được chọn lọc kỹ về chất lượng, mẫu mã theo tinh thần Korean – Morandi.",
  featuredCategorySlugs: [],
  featuredProductSlugs: [],
};

export const DEFAULT_BANK: BankSettings = {
  bankCode: "MB",
  bankName: "Ngân hàng TMCP Quân Đội (MB Bank)",
  accountNumber: "0000000000",
  accountName: "CÔNG TY NEA STATIONERY",
  vietqrEnabled: true,
};

export const DEFAULT_SHIPPING: ShippingSettings = {
  defaultFee: 30000,
  freeShipEnabled: true,
  freeShipThreshold: 299000,
  per500gFee: 5000,
  baseWeightGram: 500,
  regionFees: [
    { label: "Nội thành TP.HCM / Hà Nội", keywords: ["Hồ Chí Minh", "Hà Nội"], fee: 22000 },
    { label: "Miền Đông Nam Bộ", keywords: ["Bình Dương", "Đồng Nai", "Bà Rịa", "Vũng Tàu", "Tây Ninh"], fee: 28000 },
    { label: "Miền Trung", keywords: ["Đà Nẵng", "Huế", "Quảng Nam", "Quảng Ngãi", "Bình Định", "Khánh Hòa", "Nghệ An", "Thanh Hóa"], fee: 35000 },
    { label: "Tây Nguyên", keywords: ["Đắk Lắk", "Đắk Nông", "Lâm Đồng", "Gia Lai", "Kon Tum"], fee: 38000 },
    { label: "Miền Tây", keywords: ["Cần Thơ", "An Giang", "Kiên Giang", "Đồng Tháp", "Tiền Giang", "Vĩnh Long", "Bến Tre", "Trà Vinh", "Sóc Trăng", "Bạc Liêu", "Cà Mau", "Hậu Giang", "Long An"], fee: 32000 },
  ],
  estimatedDelivery: "2 – 5 ngày làm việc",
  returnPolicyDays: 7,
};

export const DEFAULT_PAYMENT: PaymentSettings = {
  codEnabled: true,
  codMaxAmount: 2000000,
  bankTransferEnabled: true,
  payosEnabled: false,
  vnpayEnabled: false,
  momoEnabled: false,
  zalopayEnabled: false,
  paymentExpiryMinutes: 30,
  testModeNotice: "",
};

export const DEFAULT_GENERAL: GeneralSettings = {
  lowStockThreshold: 5,
  maxImageMb: 2,
  maxVideoMb: 30,
  itemsPerPage: 12,
  storeOpen: true,
  maintenanceMessage: "Cửa hàng đang bảo trì, vui lòng quay lại sau.",
};

export interface PageContent {
  title: string;
  updatedAt?: string;
  content: string;
}

export const DEFAULT_PAGES: Record<string, PageContent> = {
  "chinh-sach-bao-mat": {
    title: "Chính sách bảo mật",
    content:
      "<h2>1. Thu thập thông tin</h2><p>NEA Stationery chỉ thu thập các thông tin cần thiết để xử lý đơn hàng: họ tên, số điện thoại, email, địa chỉ giao hàng.</p><h2>2. Sử dụng thông tin</h2><p>Thông tin của bạn được dùng để xác nhận và giao đơn hàng, hỗ trợ chăm sóc khách hàng và cải thiện dịch vụ. Chúng tôi không bán thông tin khách hàng cho bên thứ ba.</p><h2>3. Bảo mật</h2><p>Mật khẩu được mã hóa một chiều. Kết nối được bảo vệ bằng HTTPS khi triển khai production. Chúng tôi không lưu trữ thông tin thẻ ngân hàng của khách hàng.</p><h2>4. Quyền của bạn</h2><p>Bạn có thể yêu cầu xem, chỉnh sửa hoặc xóa thông tin cá nhân bằng cách liên hệ hotline hoặc email của cửa hàng.</p>",
  },
  "chinh-sach-doi-tra": {
    title: "Chính sách đổi trả",
    content:
      "<h2>1. Điều kiện đổi trả</h2><p>Sản phẩm được đổi trả trong vòng 7 ngày kể từ khi nhận hàng nếu bị lỗi từ nhà sản xuất, giao sai mẫu mã/số lượng hoặc hư hỏng trong quá trình vận chuyển.</p><h2>2. Yêu cầu sản phẩm</h2><p>Sản phẩm còn nguyên tem, nhãn, chưa qua sử dụng, có đầy đủ phụ kiện đi kèm và hóa đơn mua hàng.</p><h2>3. Quy trình</h2><p>Khách hàng liên hệ hotline hoặc Zalo kèm hình ảnh sản phẩm lỗi. Sau khi được xác nhận, khách hàng gửi sản phẩm về cửa hàng. Chi phí vận chuyển đổi trả do lỗi sản phẩm được NEA Stationery chi trả.</p><h2>4. Hoàn tiền</h2><p>Hoàn tiền qua chuyển khoản trong 3 – 5 ngày làm việc sau khi nhận lại và kiểm tra sản phẩm.</p>",
  },
  "chinh-sach-van-chuyen": {
    title: "Chính sách vận chuyển",
    content:
      "<h2>1. Phạm vi giao hàng</h2><p>NEA Stationery giao hàng toàn quốc 63 tỉnh thành.</p><h2>2. Phí vận chuyển</h2><p>Phí vận chuyển được tính theo khu vực nhận hàng và khối lượng đơn hàng, hiển thị rõ tại bước thanh toán. Miễn phí vận chuyển cho đơn hàng đạt giá trị tối thiểu theo chương trình hiện hành.</p><h2>3. Thời gian giao hàng</h2><p>Nội thành TP.HCM và Hà Nội: 1 – 2 ngày làm việc. Các tỉnh thành khác: 2 – 5 ngày làm việc.</p><h2>4. Theo dõi đơn hàng</h2><p>Khách hàng có thể tra cứu trạng thái đơn hàng bằng mã đơn hàng và số điện thoại tại trang Tra cứu đơn hàng.</p>",
  },
  "chinh-sach-thanh-toan": {
    title: "Chính sách thanh toán",
    content:
      "<h2>1. Phương thức thanh toán</h2><p>NEA Stationery hỗ trợ: thanh toán khi nhận hàng (COD), chuyển khoản ngân hàng qua VietQR và các cổng thanh toán trực tuyến (payOS, VNPay, MoMo, ZaloPay) khi được kích hoạt.</p><h2>2. Chuyển khoản ngân hàng</h2><p>Quý khách vui lòng chuyển đúng số tiền và ghi rõ mã đơn hàng trong nội dung chuyển khoản để được xác nhận nhanh nhất.</p><h2>3. Thanh toán trực tuyến</h2><p>Giao dịch được xác nhận tự động sau khi cổng thanh toán gửi webhook hợp lệ. Chúng tôi không lưu thông tin thẻ ngân hàng của khách hàng.</p><h2>4. Bảo mật</h2><p>Mọi thông tin thanh toán được xử lý qua kết nối mã hóa của đối tác thanh toán.</p>",
  },
};

/* ─────────── Hàm đọc/ghi ─────────── */

async function getRaw(key: string): Promise<unknown> {
  try {
    const row = await prisma.setting.findUnique({ where: { key } });
    return row?.value ?? null;
  } catch {
    return null;
  }
}

function merge<T extends object>(defaults: T, override: unknown): T {
  if (override && typeof override === "object" && !Array.isArray(override)) {
    return { ...defaults, ...(override as Partial<T>) };
  }
  return defaults;
}

export async function getStoreSettings(): Promise<StoreSettings> {
  return merge(DEFAULT_STORE, await getRaw("store"));
}

export async function getBankSettings(): Promise<BankSettings> {
  return merge(DEFAULT_BANK, await getRaw("bank"));
}

export async function getShippingSettings(): Promise<ShippingSettings> {
  return merge(DEFAULT_SHIPPING, await getRaw("shipping"));
}

export async function getPaymentSettings(): Promise<PaymentSettings> {
  return merge(DEFAULT_PAYMENT, await getRaw("payment"));
}

export async function getGeneralSettings(): Promise<GeneralSettings> {
  return merge(DEFAULT_GENERAL, await getRaw("general"));
}

export async function getPageContent(slug: string): Promise<PageContent> {
  const raw = await getRaw(`page.${slug}`);
  const def = DEFAULT_PAGES[slug] ?? { title: slug, content: "" };
  return merge(def, raw);
}

export async function setSetting(key: string, value: unknown, group = "general"): Promise<void> {
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: value as object, group },
    update: { value: value as object, group },
  });
}

export async function getAllSettings() {
  const [store, bank, shipping, payment, general] = await Promise.all([
    getStoreSettings(),
    getBankSettings(),
    getShippingSettings(),
    getPaymentSettings(),
    getGeneralSettings(),
  ]);
  return { store, bank, shipping, payment, general };
}

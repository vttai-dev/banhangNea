import { DEFAULT_SHIPPING, type ShippingSettings } from "@/lib/settings";

/**
 * Shipping Adapter – hiện tại dùng cấu hình thủ công theo khu vực + khối lượng.
 * Có thể cắm GHN / GHTK / Viettel Post bằng cách thêm provider mới và đăng ký vào registry.
 */
export interface ShippingQuoteInput {
  province: string;
  provinceCode?: string;
  weightGram: number;
  subtotal: number;
}

export interface ShippingQuote {
  fee: number;
  originalFee: number;
  freeShip: boolean;
  provider: string;
  estimatedDelivery: string;
}

export interface ShippingProvider {
  id: string;
  name: string;
  quote(input: ShippingQuoteInput, config: ShippingSettings): Promise<ShippingQuote>;
}

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export const manualShippingProvider: ShippingProvider = {
  id: "manual",
  name: "Giao hàng tiêu chuẩn (tính phí thủ công)",
  async quote(input, config) {
    const cfg = { ...DEFAULT_SHIPPING, ...config };
    const provinceNorm = normalize(input.province || "");

    // 1. Phí theo khu vực (khớp từ khóa tên tỉnh/thành)
    let baseFee = cfg.defaultFee;
    const region = cfg.regionFees.find((r) =>
      r.keywords.some((k) => provinceNorm.includes(normalize(k)))
    );
    if (region) baseFee = region.fee;

    // 2. Phụ phí theo khối lượng: mỗi 500g vượt quá mốc cơ bản
    const extraBlocks = Math.max(
      0,
      Math.ceil((input.weightGram - cfg.baseWeightGram) / 500)
    );
    const feeByWeight = extraBlocks * cfg.per500gFee;

    const originalFee = Math.max(0, baseFee + feeByWeight);

    // 3. Miễn phí vận chuyển theo ngưỡng giá trị đơn
    const freeShip =
      cfg.freeShipEnabled && cfg.freeShipThreshold > 0 && input.subtotal >= cfg.freeShipThreshold;

    return {
      fee: freeShip ? 0 : originalFee,
      originalFee,
      freeShip,
      provider: "manual",
      estimatedDelivery: cfg.estimatedDelivery,
    };
  },
};

const providers: Record<string, ShippingProvider> = {
  manual: manualShippingProvider,
};

export function registerShippingProvider(provider: ShippingProvider) {
  providers[provider.id] = provider;
}

export async function getShippingQuote(
  input: ShippingQuoteInput,
  config: ShippingSettings
): Promise<ShippingQuote> {
  const provider = providers["manual"] ?? manualShippingProvider;
  return provider.quote(input, config);
}

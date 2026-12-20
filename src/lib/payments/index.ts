import type { PaymentMethod } from "@prisma/client";
import type { PaymentProvider, ProviderId } from "./types";
import { codProvider } from "./cod";
import { bankTransferProvider } from "./bank-transfer";
import { payosProvider } from "./payos";
import { momoProvider, vnpayProvider, zalopayProvider } from "./others";

const registry: Record<ProviderId, PaymentProvider> = {
  COD: codProvider,
  BANK_TRANSFER: bankTransferProvider,
  PAYOS: payosProvider,
  VNPAY: vnpayProvider,
  MOMO: momoProvider,
  ZALOPAY: zalopayProvider,
};

export function getPaymentProvider(method: PaymentMethod | string): PaymentProvider {
  const provider = registry[method as ProviderId];
  if (!provider) throw new Error(`Phương thức thanh toán không hỗ trợ: ${method}`);
  return provider;
}

export function listPaymentProviders(): PaymentProvider[] {
  return Object.values(registry);
}

export * from "./types";

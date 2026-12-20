import type { PaymentMethod, PaymentStatus } from "@prisma/client";

export type ProviderId = PaymentMethod;

export interface PaymentContext {
  paymentId: string;
  orderCode: string;
  /** Mã số dùng cho cổng yêu cầu orderCode dạng số (payOS) */
  numericOrderCode: number;
  amount: number;
  description: string;
  items: { name: string; quantity: number; price: number }[];
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string | null;
  returnUrl: string;
  cancelUrl: string;
}

export interface CreatePaymentResult {
  status: PaymentStatus;
  checkoutUrl?: string;
  qrData?: string;
  transferContent?: string;
  bankInfo?: Record<string, unknown>;
  providerRef?: string;
  providerOrderId?: string;
  isTest?: boolean;
  message?: string;
}

export interface WebhookVerifyInput {
  rawBody: string;
  headers: Headers;
  query: URLSearchParams;
}

export interface WebhookResult {
  verified: boolean;
  success: boolean;
  providerOrderId: string;
  providerTxnId: string;
  amount: number;
  message?: string;
  raw?: unknown;
}

export interface PaymentProvider {
  id: ProviderId;
  label: string;
  /** Cổng đã được cấu hình biến môi trường hay chưa */
  isConfigured(): boolean;
  /** Có hỗ trợ xác thực webhook không */
  supportsWebhook: boolean;
  createPayment(ctx: PaymentContext): Promise<CreatePaymentResult>;
  verifyWebhook?(input: WebhookVerifyInput): Promise<WebhookResult>;
}

export function isPaymentTestMode(): boolean {
  return process.env.PAYMENT_TEST_MODE === "true" && process.env.NODE_ENV !== "production";
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function formatTransferAmountVnd(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount);
}

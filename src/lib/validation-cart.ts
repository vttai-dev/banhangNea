import { z } from "zod";

export const cartValidateItemsSchema = z.object({
  items: z
    .array(z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(999) }))
    .min(1)
    .max(100),
  couponCode: z.string().trim().max(40).optional().or(z.literal("")),
  province: z.string().trim().max(100).optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
});

export const couponValidateRequestSchema = z.object({
  code: z.string().trim().min(1).max(40),
  items: z
    .array(z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(999) }))
    .min(1)
    .max(100),
});

export const cancelOrderRequestSchema = z.object({
  orderCode: z.string().trim().min(4).max(40),
  phone: z.string().trim().min(9).max(20),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const shippingQuoteRequestSchema = z.object({
  province: z.string().trim().max(100).optional().or(z.literal("")),
  items: z
    .array(z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(999) }))
    .max(100)
    .optional(),
});

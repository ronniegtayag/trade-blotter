import { z } from 'zod';

export const createTradeFormSchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1, 'Symbol is required')
    .max(16, 'Max 16 characters')
    .transform((v) => v.toUpperCase()),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0'),
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a number' })
    .positive('Price must be greater than 0'),
  trader: z
    .string()
    .trim()
    .min(1, 'Trader ID is required')
    .max(64)
    .transform((v) => v.toUpperCase()),
  book: z.string().trim().min(1, 'Book is required').max(64),
  counterparty: z.string().trim().min(1, 'Counterparty is required').max(128),
});

export const amendTradeFormSchema = z.object({
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0'),
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a number' })
    .positive('Price must be greater than 0'),
  book: z.string().trim().min(1, 'Book is required').max(64),
  counterparty: z.string().trim().min(1, 'Counterparty is required').max(128),
});

export type CreateTradeFormValues = z.infer<typeof createTradeFormSchema>;
export type AmendTradeFormValues = z.infer<typeof amendTradeFormSchema>;

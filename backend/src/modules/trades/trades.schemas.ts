import { z } from 'zod';

export const createTradeSchema = z.object({
  symbol: z.string().trim().min(1).max(16).transform((s) => s.toUpperCase()),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.number().int().positive('Quantity must be a positive integer'),
  price: z.number().positive('Price must be greater than zero'),
  trader: z.string().trim().min(1, 'Trader is required').max(64).transform((s) => s.toUpperCase()),
  book: z.string().trim().min(1, 'Book is required').max(64),
  counterparty: z.string().trim().min(1, 'Counterparty is required').max(128),
});

export const amendTradeSchema = z.object({
  quantity: z.number().int().positive('Quantity must be a positive integer').optional(),
  price: z.number().positive('Price must be greater than zero').optional(),
  book: z.string().trim().min(1).max(64).optional(),
  counterparty: z.string().trim().min(1).max(128).optional(),
});

export type CreateTradeInput = z.infer<typeof createTradeSchema>;
export type AmendTradeInput = z.infer<typeof amendTradeSchema>;

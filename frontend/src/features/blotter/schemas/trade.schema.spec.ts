import { describe, expect, it } from 'vitest';
import { amendTradeFormSchema, createTradeFormSchema } from './trade.schema';

describe('createTradeFormSchema', () => {
  const valid = {
    symbol: 'aapl',
    side: 'BUY' as const,
    quantity: 100,
    price: 227.45,
    book: 'EQUITIES_US',
    counterparty: 'Goldman Sachs',
  };

  it('accepts valid input and normalizes symbol', () => {
    const parsed = createTradeFormSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.symbol).toBe('AAPL');
    }
  });

  it('rejects non-positive quantity and price', () => {
    expect(createTradeFormSchema.safeParse({ ...valid, quantity: 0 }).success).toBe(false);
    expect(createTradeFormSchema.safeParse({ ...valid, quantity: -10 }).success).toBe(false);
    expect(createTradeFormSchema.safeParse({ ...valid, price: 0 }).success).toBe(false);
  });

  it('rejects fractional share quantity', () => {
    expect(createTradeFormSchema.safeParse({ ...valid, quantity: 10.5 }).success).toBe(false);
  });

  it('rejects empty symbol', () => {
    expect(createTradeFormSchema.safeParse({ ...valid, symbol: '  ' }).success).toBe(false);
  });
});

describe('amendTradeFormSchema', () => {
  it('requires positive quantity and price', () => {
    expect(
      amendTradeFormSchema.safeParse({
        quantity: 0,
        price: 1,
        book: 'EQUITIES_US',
        counterparty: 'Citadel',
      }).success,
    ).toBe(false);
  });
});
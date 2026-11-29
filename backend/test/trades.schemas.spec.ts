import { describe, expect, it } from 'vitest';
import { amendTradeSchema, createTradeSchema } from '../src/modules/trades/trades.schemas';

describe('createTradeSchema', () => {
  const valid = {
    symbol: 'aapl',
    side: 'BUY' as const,
    quantity: 100,
    price: 187.25,
    trader: 'jsmith',
    book: 'EQUITIES_UK',
    counterparty: 'Goldman Sachs',
  };

  it('accepts valid input and normalizes symbol and trader', () => {
    const parsed = createTradeSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.symbol).toBe('AAPL');
      expect(parsed.data.trader).toBe('JSMITH');
    }
  });

  it('rejects non-positive quantity', () => {
    expect(createTradeSchema.safeParse({ ...valid, quantity: 0 }).success).toBe(false);
    expect(createTradeSchema.safeParse({ ...valid, quantity: -1 }).success).toBe(false);
  });

  it('rejects non-positive price', () => {
    expect(createTradeSchema.safeParse({ ...valid, price: 0 }).success).toBe(false);
  });

  it('rejects blank trader', () => {
    expect(createTradeSchema.safeParse({ ...valid, trader: '   ' }).success).toBe(false);
  });
});

describe('amendTradeSchema', () => {
  it('accepts partial updates', () => {
    expect(amendTradeSchema.safeParse({ price: 190 }).success).toBe(true);
  });

  it('parses empty object (service layer should reject no-op amends)', () => {
    expect(amendTradeSchema.safeParse({}).success).toBe(true);
  });

  it('rejects invalid quantity on amend', () => {
    expect(amendTradeSchema.safeParse({ quantity: 0 }).success).toBe(false);
  });
});
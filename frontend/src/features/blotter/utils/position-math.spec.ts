import { describe, expect, it } from 'vitest';
import { computeSymbolPositions } from './position-math';
import { Trade } from '../types/trade.types';

function trade(partial: Partial<Trade> & Pick<Trade, 'symbol' | 'side' | 'quantity' | 'price'>): Trade {
  return {
    id: 'id-1',
    tradeId: 'TRD-1',
    trader: 'JSMITH',
    book: 'EQUITIES_US',
    counterparty: 'Goldman Sachs',
    tradeTimestamp: '2026-01-01T00:00:00.000Z',
    status: 'ACTIVE',
    ...partial,
  };
}

describe('computeSymbolPositions', () => {
  it('computes net long, short, and flat positions', () => {
    const trades: Trade[] = [
      trade({ symbol: 'AAPL', side: 'BUY', quantity: 1000, price: 100 }),
      trade({ symbol: 'AAPL', side: 'SELL', quantity: 400, price: 110 }),
      trade({ symbol: 'TSLA', side: 'SELL', quantity: 500, price: 200, tradeId: 'TRD-2' }),
      trade({ symbol: 'MSFT', side: 'BUY', quantity: 100, price: 50, tradeId: 'TRD-3' }),
      trade({ symbol: 'MSFT', side: 'SELL', quantity: 100, price: 55, tradeId: 'TRD-4' }),
    ];

    const positions = computeSymbolPositions(trades);
    const aapl = positions.find((p) => p.symbol === 'AAPL');
    const tsla = positions.find((p) => p.symbol === 'TSLA');
    const msft = positions.find((p) => p.symbol === 'MSFT');

    expect(aapl?.netQuantity).toBe(600);
    expect(tsla?.netQuantity).toBe(-500);
    expect(msft?.netQuantity).toBe(0);
  });

  it('excludes CANCELLED trades from aggregates', () => {
    const trades: Trade[] = [
      trade({ symbol: 'AAPL', side: 'BUY', quantity: 1000, price: 100 }),
      trade({
        symbol: 'AAPL',
        side: 'SELL',
        quantity: 1000,
        price: 100,
        status: 'CANCELLED',
        tradeId: 'TRD-2',
      }),
    ];

    const [aapl] = computeSymbolPositions(trades);
    expect(aapl.netQuantity).toBe(1000);
    expect(aapl.activeTradesCount).toBe(1);
    expect(aapl.vwapSell).toBe(0);
  });

  it('handles fractional execution prices with stable VWAP math', () => {
    const trades: Trade[] = [
      trade({ symbol: 'AAPL', side: 'BUY', quantity: 1000, price: 227.4567 }),
      trade({ symbol: 'AAPL', side: 'BUY', quantity: 500, price: 227.4583, tradeId: 'TRD-2' }),
    ];

    const [aapl] = computeSymbolPositions(trades);
    expect(aapl.vwapBuy).toBeCloseTo((1000 * 227.4567 + 500 * 227.4583) / 1500, 4);
  });

  it('returns zero VWAP when buy or sell quantity is zero', () => {
    const trades: Trade[] = [
      trade({ symbol: 'NVDA', side: 'BUY', quantity: 250, price: 142.8 }),
    ];

    const [nvda] = computeSymbolPositions(trades);
    expect(nvda.vwapBuy).toBeCloseTo(142.8, 4);
    expect(nvda.vwapSell).toBe(0);
  });
});
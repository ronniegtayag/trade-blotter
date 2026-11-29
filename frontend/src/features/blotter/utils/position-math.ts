import { SymbolPosition, Trade } from '../types/trade.types';

export function computeSymbolPositions(trades: Trade[]): SymbolPosition[] {
  const map = new Map<
    string,
    {
      buyQty: number;
      buyNotional: number;
      sellQty: number;
      sellNotional: number;
      activeCount: number;
    }
  >();

  for (const trade of trades) {
    if (trade.status !== 'ACTIVE') continue;

    const current = map.get(trade.symbol) ?? {
      buyQty: 0,
      buyNotional: 0,
      sellQty: 0,
      sellNotional: 0,
      activeCount: 0,
    };

    const notional = trade.quantity * trade.price;
    if (trade.side === 'BUY') {
      current.buyQty += trade.quantity;
      current.buyNotional += notional;
    } else {
      current.sellQty += trade.quantity;
      current.sellNotional += notional;
    }
    current.activeCount += 1;
    map.set(trade.symbol, current);
  }

  return Array.from(map.entries())
    .map(([symbol, agg]) => ({
      symbol,
      netQuantity: agg.buyQty - agg.sellQty,
      buyQuantity: agg.buyQty,
      sellQuantity: agg.sellQty,
      vwapBuy: agg.buyQty > 0 ? agg.buyNotional / agg.buyQty : 0,
      vwapSell: agg.sellQty > 0 ? agg.sellNotional / agg.sellQty : 0,
      grossNotional: agg.buyNotional + agg.sellNotional,
      activeTradesCount: agg.activeCount,
    }))
    .sort((a, b) => b.grossNotional - a.grossNotional);
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(value);
}

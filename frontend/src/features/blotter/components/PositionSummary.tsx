'use client';

import { useMemo } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, DollarSign, Layers } from 'lucide-react';
import { Trade } from '../types/trade.types';
import {
  computeSymbolPositions,
  formatCompactCurrency,
  formatCurrency,
} from '../utils/position-math';

interface PositionSummaryProps {
  trades: Trade[];
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
}

export function PositionSummary({
  trades,
  selectedSymbol,
  onSelectSymbol,
}: PositionSummaryProps) {
  const positions = useMemo(() => computeSymbolPositions(trades), [trades]);

  const totals = useMemo(() => {
    let activeCount = 0;
    let cancelledCount = 0;
    let buyNotional = 0;
    let sellNotional = 0;

    for (const t of trades) {
      if (t.status === 'CANCELLED') {
        cancelledCount += 1;
        continue;
      }
      activeCount += 1;
      const notional = t.quantity * t.price;
      if (t.side === 'BUY') buyNotional += notional;
      else sellNotional += notional;
    }

    return {
      activeCount,
      cancelledCount,
      buyNotional,
      sellNotional,
      grossNotional: buyNotional + sellNotional,
    };
  }, [trades]);

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Gross Executed Notional</span>
            <DollarSign className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-100">
            {formatCompactCurrency(totals.grossNotional)}
          </div>
          <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
            {formatCurrency(totals.grossNotional)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Buy Side Volume</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-emerald-400">
            {formatCompactCurrency(totals.buyNotional)}
          </div>
          <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
            {formatCurrency(totals.buyNotional)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Sell Side Volume</span>
            <ArrowDownRight className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-rose-400">
            {formatCompactCurrency(totals.sellNotional)}
          </div>
          <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
            {formatCurrency(totals.sellNotional)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Blotter Tickets</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono text-xl font-semibold tabular-nums text-slate-100">
            <span>{totals.activeCount} Active</span>
            <span className="text-xs font-normal text-slate-500">
              / {totals.cancelledCount} Cancelled
            </span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {positions.length} active equity symbols
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Layers className="h-3.5 w-3.5 text-sky-400" />
            <span>Net Desk Position &amp; VWAP by Ticker (Click to filter)</span>
          </div>
          {selectedSymbol && (
            <button
              type="button"
              onClick={() => onSelectSymbol('')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              Clear ticker filter ({selectedSymbol})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {positions.map((pos) => {
            const isSelected = selectedSymbol === pos.symbol;
            const isLong = pos.netQuantity > 0;
            const isShort = pos.netQuantity < 0;

            return (
              <button
                key={pos.symbol}
                type="button"
                onClick={() => onSelectSymbol(isSelected ? '' : pos.symbol)}
                className={`rounded-md border p-2.5 text-left transition ${
                  isSelected
                    ? 'border-sky-500 bg-sky-950/50 ring-1 ring-sky-500/40'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-100">{pos.symbol}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      isLong
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : isShort
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isLong ? 'LONG' : isShort ? 'SHORT' : 'FLAT'}
                  </span>
                </div>
                <div
                  className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                    isLong
                      ? 'text-emerald-400'
                      : isShort
                        ? 'text-rose-400'
                        : 'text-slate-300'
                  }`}
                >
                  {pos.netQuantity > 0 ? `+${pos.netQuantity.toLocaleString()}` : pos.netQuantity.toLocaleString()}
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                  VWAP {formatCurrency(pos.vwapBuy || pos.vwapSell)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

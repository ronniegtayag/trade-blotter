'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import {
  amendTradeFormSchema,
  AmendTradeFormValues,
  createTradeFormSchema,
  CreateTradeFormValues,
} from '../schemas/trade.schema';
import { Trade } from '../types/trade.types';
import { useBlotterStore } from '../store/use-blotter-store';

interface TradeFormModalProps {
  open: boolean;
  mode: 'create' | 'amend';
  trade?: Trade | null;
  onClose: () => void;
}

const DEFAULT_BOOKS = ['EQUITIES_US', 'EQUITIES_UK', 'TECH_GROWTH'];
const DEFAULT_COUNTERPARTIES = [
  'Goldman Sachs',
  'JP Morgan',
  'Morgan Stanley',
  'Citadel',
  'Barclays',
];

export function TradeFormModal({ open, mode, trade, onClose }: TradeFormModalProps) {
  const { createTrade, amendTrade } = useBlotterStore();
  const [submitting, setSubmitting] = useState(false);

  const isAmend = mode === 'amend' && Boolean(trade);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CreateTradeFormValues>({
    resolver: zodResolver(isAmend ? (amendTradeFormSchema as never) : createTradeFormSchema),
    defaultValues: {
      symbol: 'AAPL',
      side: 'BUY',
      quantity: 500,
      price: 227.5,
      trader: 'JSMITH',
      book: 'EQUITIES_US',
      counterparty: 'Goldman Sachs',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (isAmend && trade) {
      reset({
        symbol: trade.symbol,
        side: trade.side,
        quantity: trade.quantity,
        price: trade.price,
        trader: trade.trader,
        book: trade.book,
        counterparty: trade.counterparty,
      });
    } else {
      reset({
        symbol: 'AAPL',
        side: 'BUY',
        quantity: 500,
        price: 227.5,
        trader: 'JSMITH',
        book: 'EQUITIES_US',
        counterparty: 'Goldman Sachs',
      });
    }
  }, [open, isAmend, trade, reset]);

  if (!open) return null;

  const qty = Number(watch('quantity')) || 0;
  const px = Number(watch('price')) || 0;
  const estNotional = qty * px;

  const onSubmit = async (values: CreateTradeFormValues) => {
    setSubmitting(true);
    try {
      if (isAmend && trade) {
        const payload: AmendTradeFormValues = {
          quantity: values.quantity,
          price: values.price,
          book: values.book,
          counterparty: values.counterparty,
        };
        const updated = await amendTrade(trade.tradeId, payload);
        toast.success(`Amended ${updated.tradeId} (${updated.symbol})`);
      } else {
        const created = await createTrade(values);
        toast.success(`Booked ${created.tradeId}: ${created.side} ${created.quantity} ${created.symbol}`);
      }
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Trade submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              {isAmend ? `Amend Trade ${trade?.tradeId}` : 'Book New Equity Trade'}
            </h2>
            <p className="text-xs text-slate-400">
              {isAmend
                ? 'Modify quantity, price, book, or counterparty on an ACTIVE execution'
                : 'Submit an institutional equity execution to the live blotter'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300">Ticker Symbol</label>
              <input
                type="text"
                disabled={isAmend}
                {...register('symbol')}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm uppercase text-slate-100 disabled:opacity-50"
              />
              {errors.symbol && (
                <p className="mt-1 text-xs text-rose-400">{errors.symbol.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Side</label>
              <select
                disabled={isAmend}
                {...register('side')}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-50"
              >
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300">Quantity (Shares)</label>
              <input
                type="number"
                step="1"
                {...register('quantity')}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-rose-400">{errors.quantity.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Execution Price ($)</label>
              <input
                type="number"
                step="0.0001"
                {...register('price')}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
              />
              {errors.price && (
                <p className="mt-1 text-xs text-rose-400">{errors.price.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300">Trader ID</label>
              <input
                type="text"
                disabled={isAmend}
                {...register('trader')}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm uppercase text-slate-100 disabled:opacity-50"
              />
              {errors.trader && (
                <p className="mt-1 text-xs text-rose-400">{errors.trader.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Trading Book</label>
              <select
                {...register('book')}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100"
              >
                {DEFAULT_BOOKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Counterparty</label>
            <input
              type="text"
              list="counterparty-options"
              {...register('counterparty')}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
            <datalist id="counterparty-options">
              {DEFAULT_COUNTERPARTIES.map((cp) => (
                <option key={cp} value={cp} />
              ))}
            </datalist>
            {errors.counterparty && (
              <p className="mt-1 text-xs text-rose-400">{errors.counterparty.message}</p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/90 px-4 py-2.5">
            <span className="text-xs text-slate-400">Estimated Gross Notional</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-sky-400">
              ${estNotional.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : isAmend ? 'Save Amendment' : 'Book Execution'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

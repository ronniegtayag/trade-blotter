'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Trade } from '../types/trade.types';
import { useBlotterStore } from '../store/use-blotter-store';

interface CancelTradeDialogProps {
  trade: Trade | null;
  onClose: () => void;
}

export function CancelTradeDialog({ trade, onClose }: CancelTradeDialogProps) {
  const { cancelTrade } = useBlotterStore();
  const [submitting, setSubmitting] = useState(false);

  if (!trade) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await cancelTrade(trade.tradeId);
      toast.success(`Trade ${trade.tradeId} marked as CANCELLED`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel trade');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-rose-500/15 p-2 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Cancel Trade {trade.tradeId}?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              This will transition{' '}
              <span className="font-mono font-semibold text-slate-200">
                {trade.side} {trade.quantity.toLocaleString()} {trade.symbol} @ ${trade.price.toFixed(4)}
              </span>{' '}
              from <span className="text-sky-300">ACTIVE</span> to{' '}
              <span className="text-rose-300">CANCELLED</span>. Cancelled trades remain visible on the
              blotter for audit compliance and cannot be amended later.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-700 px-3.5 py-1.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            Keep Active
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={submitting}
            className="rounded-md bg-rose-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            {submitting ? 'Cancelling...' : 'Confirm Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useEffect } from 'react';
import { Clock, History, X } from 'lucide-react';
import { Trade } from '../types/trade.types';
import { useBlotterStore } from '../store/use-blotter-store';

interface AuditTrailDrawerProps {
  trade: Trade | null;
  onClose: () => void;
}

export function AuditTrailDrawer({ trade, onClose }: AuditTrailDrawerProps) {
  const { auditLogs, auditLoading, fetchAuditLogs } = useBlotterStore();

  useEffect(() => {
    if (trade) {
      void fetchAuditLogs(trade.tradeId);
    }
  }, [trade, fetchAuditLogs]);

  if (!trade) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-sky-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Audit History — <span className="font-mono text-sky-400">{trade.tradeId}</span>
              </h3>
              <p className="text-xs text-slate-400">
                {trade.side} {trade.quantity.toLocaleString()} {trade.symbol} ({trade.book})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {auditLoading ? (
            <p className="text-sm text-slate-400">Loading BullMQ audit trail...</p>
          ) : auditLogs.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
              No post-seed amendment or cancellation events recorded yet for{' '}
              <span className="font-mono text-slate-200">{trade.tradeId}</span>.
            </div>
          ) : (
            <ol className="relative space-y-4 border-l border-slate-700 pl-4">
              {auditLogs.map((entry) => (
                <li key={entry.id} className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        entry.action === 'CREATED'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : entry.action === 'AMENDED'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {entry.action}
                    </span>
                    <div className="text-right">
                      {entry.performedBy && (
                        <p className="font-mono text-[10px] text-slate-400">{entry.performedBy}</p>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {new Date(entry.performedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  {entry.changes && (
                    <pre className="mt-2 max-h-44 overflow-auto rounded bg-slate-900 p-2 font-mono text-[11px] text-slate-300">
                      {JSON.stringify(entry.changes, null, 2)}
                    </pre>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

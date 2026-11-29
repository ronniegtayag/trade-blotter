'use client';

import { useEffect, useMemo, useState } from 'react';
import { Radio, Terminal } from 'lucide-react';
import { clientEnv } from '@/core/config/env';
import { useAuthStore } from '@/features/auth/store/use-auth-store';
import { useBlotterStore } from '@/features/blotter/store/use-blotter-store';
import { BlotterStreamEvent, Trade } from '@/features/blotter/types/trade.types';
import { PositionSummary } from '@/features/blotter/components/PositionSummary';
import { BlotterToolbar } from '@/features/blotter/components/BlotterToolbar';
import { TradeBlotterGrid } from '@/features/blotter/components/TradeBlotterGrid';
import { TradeFormModal } from '@/features/blotter/components/TradeFormModal';
import { CancelTradeDialog } from '@/features/blotter/components/CancelTradeDialog';
import { AuditTrailDrawer } from '@/features/blotter/components/AuditTrailDrawer';

export default function TradeBlotterPage() {
  const { user, fetchMe, logout } = useAuthStore();
  const {
    trades,
    loading,
    connected,
    error,
    highlightedTradeIds,
    fetchTrades,
    applyStreamEvent,
    setConnected,
  } = useBlotterStore();

  const canMutate = user?.role === 'TRADER' || user?.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [selectedSymbol, setSelectedSymbol] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sideFilter, setSideFilter] = useState('ALL');
  const [bookFilter, setBookFilter] = useState('ALL');

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'amend';
    trade: Trade | null;
  }>({ open: false, mode: 'create', trade: null });
  const [cancelTarget, setCancelTarget] = useState<Trade | null>(null);
  const [auditTarget, setAuditTarget] = useState<Trade | null>(null);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!user) return;

    void fetchTrades();

    const streamBase = clientEnv.NEXT_PUBLIC_API_URL || '';
    const source = new EventSource(`${streamBase}/api/trades/stream`, { withCredentials: true });
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.addEventListener('trade-update', (msg) => {
      try {
        const parsed = JSON.parse((msg as MessageEvent).data) as BlotterStreamEvent;
        applyStreamEvent(parsed);
      } catch {
        // Ignore malformed SSE frame
      }
    });

    return () => {
      source.close();
      setConnected(false);
    };
  }, [user, fetchTrades, applyStreamEvent, setConnected]);

  const books = useMemo(
    () => Array.from(new Set(trades.map((t) => t.book))).sort(),
    [trades],
  );

  const filteredTrades = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trades.filter((t) => {
      if (selectedSymbol && t.symbol !== selectedSymbol) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (sideFilter !== 'ALL' && t.side !== sideFilter) return false;
      if (bookFilter !== 'ALL' && t.book !== bookFilter) return false;
      if (q) {
        const haystack =
          `${t.tradeId} ${t.symbol} ${t.trader} ${t.book} ${t.counterparty}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [trades, search, selectedSymbol, statusFilter, sideFilter, bookFilter]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/95 px-6 py-3.5 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-100">
                  EQUITY EXECUTION BLOTTER
                </h1>
                <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400">
                  INSTITUTIONAL DESK
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Real-time trade capture, amendment workflow &amp; net position exposure
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden text-right sm:block">
                <p className="font-mono text-xs font-semibold text-slate-200">{user.traderCode}</p>
                <p className="text-[10px] uppercase tracking-wide text-slate-500">{user.role}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => void logout().then(() => { window.location.href = '/login'; })}
              className="rounded-md border border-slate-700 px-3 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Sign out
            </button>
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
                connected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${connected ? 'animate-pulse' : ''}`} />
              <span>{connected ? 'SSE STREAM: LIVE' : 'RECONNECTING...'}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-4 px-6 py-5">
        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <PositionSummary
          trades={trades}
          selectedSymbol={selectedSymbol}
          onSelectSymbol={setSelectedSymbol}
        />

        <BlotterToolbar
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          sideFilter={sideFilter}
          onSideChange={setSideFilter}
          bookFilter={bookFilter}
          onBookChange={setBookFilter}
          books={books}
          filteredCount={filteredTrades.length}
          totalCount={trades.length}
          loading={loading}
          canMutate={canMutate}
          onRefresh={() => void fetchTrades()}
          onOpenCreate={() => setFormModalState({ open: true, mode: 'create', trade: null })}
          onResetFilters={() => {
            setSearch('');
            setSelectedSymbol('');
            setStatusFilter('ALL');
            setSideFilter('ALL');
            setBookFilter('ALL');
          }}
        />

        <TradeBlotterGrid
          trades={filteredTrades}
          highlightedTradeIds={highlightedTradeIds}
          canMutate={canMutate}
          onAmend={(trade) => setFormModalState({ open: true, mode: 'amend', trade })}
          onCancel={(trade) => setCancelTarget(trade)}
          onViewAudit={(trade) => setAuditTarget(trade)}
        />
      </main>

      <TradeFormModal
        open={formModalState.open}
        mode={formModalState.mode}
        trade={formModalState.trade}
        onClose={() => setFormModalState({ open: false, mode: 'create', trade: null })}
      />

      <CancelTradeDialog trade={cancelTarget} onClose={() => setCancelTarget(null)} />

      <AuditTrailDrawer trade={auditTarget} onClose={() => setAuditTarget(null)} />
    </div>
  );
}

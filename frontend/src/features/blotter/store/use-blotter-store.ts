import { create } from 'zustand';
import { apiRequest } from '@/core/api/http-client';
import { BlotterStreamEvent, Trade, TradeAuditLog } from '../types/trade.types';
import { AmendTradeFormValues, CreateTradeFormValues } from '../schemas/trade.schema';

interface BlotterState {
  trades: Trade[];
  loading: boolean;
  connected: boolean;
  error: string | null;
  highlightedTradeIds: Record<string, number>;
  auditLogs: TradeAuditLog[];
  auditLoading: boolean;
  fetchTrades: () => Promise<void>;
  createTrade: (input: CreateTradeFormValues) => Promise<Trade>;
  amendTrade: (tradeId: string, input: AmendTradeFormValues) => Promise<Trade>;
  cancelTrade: (tradeId: string) => Promise<Trade>;
  fetchAuditLogs: (tradeId: string) => Promise<void>;
  applyStreamEvent: (event: BlotterStreamEvent) => void;
  setConnected: (connected: boolean) => void;
}

export const useBlotterStore = create<BlotterState>((set) => ({
  trades: [],
  loading: false,
  connected: false,
  error: null,
  highlightedTradeIds: {},
  auditLogs: [],
  auditLoading: false,

  fetchTrades: async () => {
    set({ loading: true, error: null });
    try {
      const trades = await apiRequest<Trade[]>('/api/trades');
      set({ trades, loading: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to load trades',
        loading: false,
      });
    }
  },

  createTrade: async (input) => {
    const created = await apiRequest<Trade>('/api/trades', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    set((state) => {
      const exists = state.trades.some((t) => t.tradeId === created.tradeId);
      return {
        trades: exists ? state.trades : [created, ...state.trades],
        highlightedTradeIds: { ...state.highlightedTradeIds, [created.tradeId]: Date.now() },
      };
    });
    return created;
  },

  amendTrade: async (tradeId, input) => {
    const updated = await apiRequest<Trade>(`/api/trades/${encodeURIComponent(tradeId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    set((state) => ({
      trades: state.trades.map((t) => (t.tradeId === tradeId ? updated : t)),
      highlightedTradeIds: { ...state.highlightedTradeIds, [tradeId]: Date.now() },
    }));
    return updated;
  },

  cancelTrade: async (tradeId) => {
    const cancelled = await apiRequest<Trade>(`/api/trades/${encodeURIComponent(tradeId)}/cancel`, {
      method: 'POST',
    });
    set((state) => ({
      trades: state.trades.map((t) => (t.tradeId === tradeId ? cancelled : t)),
      highlightedTradeIds: { ...state.highlightedTradeIds, [tradeId]: Date.now() },
    }));
    return cancelled;
  },

  fetchAuditLogs: async (tradeId) => {
    set({ auditLoading: true, auditLogs: [] });
    try {
      const auditLogs = await apiRequest<TradeAuditLog[]>(
        `/api/trades/${encodeURIComponent(tradeId)}/audit`,
      );
      set({ auditLogs, auditLoading: false });
    } catch {
      set({ auditLogs: [], auditLoading: false });
    }
  },

  applyStreamEvent: (event) => {
    set((state) => {
      const idx = state.trades.findIndex((t) => t.tradeId === event.trade.tradeId);
      const nextHighlights = {
        ...state.highlightedTradeIds,
        [event.trade.tradeId]: Date.now(),
      };

      if (event.type === 'TRADE_CREATED') {
        if (idx >= 0) {
          const copy = [...state.trades];
          copy[idx] = event.trade;
          return { trades: copy, highlightedTradeIds: nextHighlights };
        }
        return { trades: [event.trade, ...state.trades], highlightedTradeIds: nextHighlights };
      }

      if (idx >= 0) {
        const copy = [...state.trades];
        copy[idx] = event.trade;
        return { trades: copy, highlightedTradeIds: nextHighlights };
      }

      return { trades: [event.trade, ...state.trades], highlightedTradeIds: nextHighlights };
    });
  },

  setConnected: (connected) => set({ connected }),
}));

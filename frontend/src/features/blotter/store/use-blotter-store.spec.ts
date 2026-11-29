import { beforeEach, describe, expect, it } from 'vitest';
import { useBlotterStore } from './use-blotter-store';
import { Trade } from '../types/trade.types';

const baseTrade: Trade = {
  id: 'uuid-1',
  tradeId: 'TRD-100',
  symbol: 'AAPL',
  side: 'BUY',
  quantity: 500,
  price: 227.5,
  trader: 'JSMITH',
  book: 'EQUITIES_US',
  counterparty: 'Goldman Sachs',
  tradeTimestamp: '2026-01-01T00:00:00.000Z',
  status: 'ACTIVE',
};

describe('useBlotterStore.applyStreamEvent', () => {
  beforeEach(() => {
    useBlotterStore.setState({
      trades: [baseTrade],
      highlightedTradeIds: {},
      loading: false,
      connected: false,
      error: null,
      auditLogs: [],
      auditLoading: false,
    });
  });

  it('does not duplicate rows on TRADE_CREATED when trade already exists', () => {
    const { applyStreamEvent } = useBlotterStore.getState();
    applyStreamEvent({
      type: 'TRADE_CREATED',
      timestamp: new Date().toISOString(),
      trade: { ...baseTrade, quantity: 600 },
    });

    const { trades, highlightedTradeIds } = useBlotterStore.getState();
    expect(trades).toHaveLength(1);
    expect(trades[0].quantity).toBe(600);
    expect(highlightedTradeIds[baseTrade.tradeId]).toBeDefined();
  });

  it('updates row in place for TRADE_AMENDED and TRADE_CANCELLED', () => {
    const { applyStreamEvent } = useBlotterStore.getState();

    applyStreamEvent({
      type: 'TRADE_AMENDED',
      timestamp: new Date().toISOString(),
      trade: { ...baseTrade, price: 230 },
    });
    expect(useBlotterStore.getState().trades[0].price).toBe(230);

    applyStreamEvent({
      type: 'TRADE_CANCELLED',
      timestamp: new Date().toISOString(),
      trade: { ...baseTrade, status: 'CANCELLED' },
    });
    const state = useBlotterStore.getState();
    expect(state.trades[0].status).toBe('CANCELLED');
    expect(state.highlightedTradeIds[baseTrade.tradeId]).toBeDefined();
  });
});
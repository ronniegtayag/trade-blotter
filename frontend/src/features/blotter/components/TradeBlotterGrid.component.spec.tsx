import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TradeBlotterGrid } from './TradeBlotterGrid';
import { Trade } from '../types/trade.types';

const active: Trade = {
  id: '1',
  tradeId: 'TRD-ACTIVE',
  symbol: 'AAPL',
  side: 'BUY',
  quantity: 100,
  price: 100,
  trader: 'JSMITH',
  book: 'EQUITIES_US',
  counterparty: 'Goldman Sachs',
  tradeTimestamp: '2026-01-01T00:00:00.000Z',
  status: 'ACTIVE',
};

const cancelled: Trade = { ...active, tradeId: 'TRD-CANCELLED', status: 'CANCELLED' };

describe('TradeBlotterGrid', () => {
  it('disables amend and cancel on cancelled rows', () => {
    render(
      <TradeBlotterGrid
        trades={[cancelled]}
        highlightedTradeIds={{}}
        canMutate
        onAmend={vi.fn()}
        onCancel={vi.fn()}
        onViewAudit={vi.fn()}
      />,
    );

    expect(screen.getByTitle('Cancelled trades cannot be amended')).toBeDisabled();
    expect(screen.getByTitle('Trade already cancelled')).toBeDisabled();
    const cancelledCell = screen.getByText('TRD-CANCELLED').closest('td');
    expect(cancelledCell).toHaveClass('line-through');
  });

  it('keeps amend and cancel enabled for active rows', () => {
    render(
      <TradeBlotterGrid
        trades={[active]}
        highlightedTradeIds={{}}
        canMutate
        onAmend={vi.fn()}
        onCancel={vi.fn()}
        onViewAudit={vi.fn()}
      />,
    );

    expect(screen.getByTitle('Amend trade')).toBeEnabled();
    expect(screen.getByTitle('Cancel trade')).toBeEnabled();
  });
});
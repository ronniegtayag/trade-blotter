import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PositionSummary } from './PositionSummary';
import { Trade } from '../types/trade.types';

const trades: Trade[] = [
  {
    id: '1',
    tradeId: 'TRD-1',
    symbol: 'AAPL',
    side: 'BUY',
    quantity: 100,
    price: 200,
    trader: 'JSMITH',
    book: 'EQUITIES_US',
    counterparty: 'Goldman Sachs',
    tradeTimestamp: '2026-01-01T00:00:00.000Z',
    status: 'ACTIVE',
  },
  {
    id: '2',
    tradeId: 'TRD-2',
    symbol: 'MSFT',
    side: 'SELL',
    quantity: 50,
    price: 400,
    trader: 'JSMITH',
    book: 'EQUITIES_US',
    counterparty: 'Citadel',
    tradeTimestamp: '2026-01-02T00:00:00.000Z',
    status: 'ACTIVE',
  },
];

describe('PositionSummary', () => {
  it('toggles ticker filter when badge is clicked', async () => {
    const user = userEvent.setup();
    const onSelectSymbol = vi.fn();

    const { rerender } = render(
      <PositionSummary trades={trades} selectedSymbol="" onSelectSymbol={onSelectSymbol} />,
    );

    await user.click(screen.getByRole('button', { name: /AAPL.*LONG/i }));
    expect(onSelectSymbol).toHaveBeenCalledWith('AAPL');

    rerender(
      <PositionSummary trades={trades} selectedSymbol="AAPL" onSelectSymbol={onSelectSymbol} />,
    );
    await user.click(screen.getByRole('button', { name: /AAPL.*LONG/i }));
    expect(onSelectSymbol).toHaveBeenLastCalledWith('');
  });
});
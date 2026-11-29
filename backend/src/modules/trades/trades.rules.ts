import { TradeStatus } from './trades.types';

export function assertCanAmendTrade(status: TradeStatus): void {
  if (status === 'CANCELLED') {
    throw new Error('TRADE_CANCELLED_IMMUTABLE');
  }
}

export function assertCanCancelTrade(status: TradeStatus): void {
  if (status === 'CANCELLED') {
    throw new Error('TRADE_ALREADY_CANCELLED');
  }
}

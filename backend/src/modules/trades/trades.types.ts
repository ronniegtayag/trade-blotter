export type TradeSide = 'BUY' | 'SELL';
export type TradeStatus = 'ACTIVE' | 'CANCELLED';

export interface Trade {
  id: string;
  tradeId: string;
  symbol: string;
  side: TradeSide;
  quantity: number;
  price: number;
  trader: string;
  book: string;
  counterparty: string;
  tradeTimestamp: string;
  status: TradeStatus;
}

export type BlotterEventType = 'TRADE_CREATED' | 'TRADE_AMENDED' | 'TRADE_CANCELLED';

export interface BlotterStreamEvent {
  type: BlotterEventType;
  correlationId?: string;
  timestamp: string;
  trade: Trade;
}

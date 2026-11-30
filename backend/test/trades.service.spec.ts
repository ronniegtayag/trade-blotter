import { ConflictException } from '@nestjs/common';
import { TradeStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestUser } from '../src/core/auth/auth.types';
import { TradesService } from '../src/modules/trades/trades.service';
import { BLOTTER_PUBSUB_CHANNEL } from '../src/modules/trades/trades.constants';

const traderUser: RequestUser = {
  id: 'user-trader',
  email: 'trader@desk.local',
  traderCode: 'JSMITH',
  role: 'TRADER',
  allowedBooks: ['EQUITIES_US', 'TECH_GROWTH'],
};

function buildService() {
  const prisma = {
    trade: {
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn().mockResolvedValue({
        id: 'uuid-1',
        tradeId: 'TRD-100001',
        symbol: 'AAPL',
        side: 'BUY',
        quantity: 500,
        price: { toString: () => '227.4500' },
        trader: 'JSMITH',
        book: 'EQUITIES_US',
        counterparty: 'Goldman Sachs',
        tradeTimestamp: new Date('2026-01-01T12:00:00.000Z'),
        status: TradeStatus.ACTIVE,
      }),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
  };

  const redis = {
    publisher: {
      publish: vi.fn().mockResolvedValue(1),
    },
  };

  const auditQueue = {
    add: vi.fn().mockResolvedValue({ id: 'job-1' }),
  };

  const service = new TradesService(prisma as never, redis as never, auditQueue as never);

  return { service, prisma, redis, auditQueue };
}

describe('TradesService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('createTrade persists ACTIVE trade, enqueues CREATED, and publishes TRADE_CREATED', async () => {
    const { service, prisma, redis, auditQueue } = buildService();

    const created = await service.createTrade(
      {
        symbol: 'AAPL',
        side: 'BUY',
        quantity: 500,
        price: 227.45,
        book: 'EQUITIES_US',
        counterparty: 'Goldman Sachs',
      },
      traderUser,
      'corr-create-1',
    );

    expect(created.tradeId).toBe('TRD-100001');
    expect(created.status).toBe('ACTIVE');
    expect(created.trader).toBe('JSMITH');
    expect(prisma.trade.create).toHaveBeenCalledOnce();

    expect(auditQueue.add).toHaveBeenCalledWith(
      'record-audit',
      expect.objectContaining({
        tradeId: 'TRD-100001',
        action: 'CREATED',
        performedBy: 'JSMITH',
        correlationId: 'corr-create-1',
      }),
    );

    expect(redis.publisher.publish).toHaveBeenCalledWith(
      BLOTTER_PUBSUB_CHANNEL,
      expect.stringContaining('"type":"TRADE_CREATED"'),
    );
  });

  it('amendTrade throws ConflictException when trade is CANCELLED', async () => {
    const { service, prisma } = buildService();
    prisma.trade.findUnique.mockResolvedValue({
      id: 'uuid-1',
      tradeId: 'TRD-100002',
      symbol: 'MSFT',
      side: 'SELL',
      quantity: 100,
      price: { toString: () => '400.0000' },
      trader: 'JSMITH',
      book: 'EQUITIES_US',
      counterparty: 'Citadel',
      tradeTimestamp: new Date(),
      status: TradeStatus.CANCELLED,
    });

    await expect(
      service.amendTrade(
        'TRD-100002',
        { quantity: 200, price: 401, book: 'EQUITIES_US', counterparty: 'Citadel' },
        traderUser,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('cancelTrade throws ConflictException when trade is already CANCELLED', async () => {
    const { service, prisma } = buildService();
    prisma.trade.findUnique.mockResolvedValue({
      id: 'uuid-1',
      tradeId: 'TRD-100003',
      symbol: 'NVDA',
      side: 'BUY',
      quantity: 50,
      price: { toString: () => '140.0000' },
      trader: 'JSMITH',
      book: 'EQUITIES_US',
      counterparty: 'Barclays',
      tradeTimestamp: new Date(),
      status: TradeStatus.CANCELLED,
    });
    prisma.trade.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.cancelTrade('TRD-100003', traderUser)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
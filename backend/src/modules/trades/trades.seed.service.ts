import { Injectable, OnModuleInit } from '@nestjs/common';
import { TradeSide, TradeStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { logger } from '../../core/logger/correlation-logger';

const UNIVERSE: Array<{ symbol: string; basePrice: number }> = [
  { symbol: 'AAPL', basePrice: 227.45 },
  { symbol: 'MSFT', basePrice: 534.22 },
  { symbol: 'TSLA', basePrice: 341.75 },
  { symbol: 'NVDA', basePrice: 142.80 },
  { symbol: 'GOOGL', basePrice: 186.10 },
  { symbol: 'AMZN', basePrice: 212.50 },
  { symbol: 'JPM', basePrice: 248.90 },
  { symbol: 'GS', basePrice: 562.30 },
];

const TRADERS = ['JSMITH', 'ABROWN', 'MJONES', 'KPATEL', 'LCHEN'];
const BOOKS = ['EQUITIES_US', 'EQUITIES_UK', 'TECH_GROWTH'];
const COUNTERPARTIES = ['Goldman Sachs', 'JP Morgan', 'Morgan Stanley', 'Citadel', 'Barclays'];

@Injectable()
export class TradesSeedService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const existingCount = await this.prisma.trade.count();
    if (existingCount > 0) {
      logger.info({ existingCount }, 'Skipping startup seed; trades already present');
      return;
    }

    const seedCount = 250;
    const baseTime = Date.UTC(2026, 7, 18, 9, 0, 0);
    const records = Array.from({ length: seedCount }, (_, idx) => {
      const seq = 100001 + idx;
      const asset = UNIVERSE[idx % UNIVERSE.length];
      const drift = (((idx * 17) % 21) - 10) * 0.004;
      const price = Number((asset.basePrice * (1 + drift)).toFixed(4));
      const quantity = ((idx % 20) + 1) * 250;
      const side: TradeSide = idx % 2 === 0 ? TradeSide.BUY : TradeSide.SELL;
      const status: TradeStatus = idx % 7 === 0 ? TradeStatus.CANCELLED : TradeStatus.ACTIVE;

      return {
        tradeId: `TRD-${seq}`,
        symbol: asset.symbol,
        side,
        quantity,
        price,
        trader: TRADERS[idx % TRADERS.length],
        book: BOOKS[idx % BOOKS.length],
        counterparty: COUNTERPARTIES[idx % COUNTERPARTIES.length],
        tradeTimestamp: new Date(baseTime + idx * 45_000),
        status,
      };
    });

    await this.prisma.trade.createMany({
      data: records,
      skipDuplicates: true,
    });

    logger.info({ seeded: seedCount }, 'Seeded initial equity trades');
  }
}

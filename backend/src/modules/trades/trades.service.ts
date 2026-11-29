import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Trade as PrismaTrade, TradeStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.module';
import { withCorrelation } from '../../core/logger/correlation-logger';
import {
  AmendTradeInput,
  amendTradeSchema,
  CreateTradeInput,
  createTradeSchema,
} from './trades.schemas';
import { RequestUser } from '../../core/auth/auth.types';
import { assertRoleCanMutate, validateBookAccess } from './trades.access';
import { assertCanAmendTrade } from './trades.rules';
import { BlotterStreamEvent, Trade } from './trades.types';
import { BLOTTER_PUBSUB_CHANNEL, TRADE_AUDIT_QUEUE } from './trades.constants';

@Injectable()
export class TradesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @InjectQueue(TRADE_AUDIT_QUEUE) private readonly auditQueue: Queue,
  ) { }

  private toDto(row: PrismaTrade): Trade {
    return {
      id: row.id,
      tradeId: row.tradeId,
      symbol: row.symbol,
      side: row.side,
      quantity: row.quantity,
      price: Number(row.price),
      trader: row.trader,
      book: row.book,
      counterparty: row.counterparty,
      tradeTimestamp: row.tradeTimestamp.toISOString(),
      status: row.status,
    };
  }

  private async publishEvent(event: BlotterStreamEvent): Promise<void> {
    await this.redis.publisher.publish(BLOTTER_PUBSUB_CHANNEL, JSON.stringify(event));
  }

  async listTrades(filters?: {
    status?: string;
    side?: string;
    symbol?: string;
    trader?: string;
    book?: string;
  }): Promise<Trade[]> {
    const rows: PrismaTrade[] = await this.prisma.trade.findMany({
      where: {
        ...(filters?.status && filters.status !== 'ALL' ? { status: filters.status as TradeStatus } : {}),
        ...(filters?.side && filters.side !== 'ALL' ? { side: filters.side as 'BUY' | 'SELL' } : {}),
        ...(filters?.symbol ? { symbol: filters.symbol.trim().toUpperCase() } : {}),
        ...(filters?.trader ? { trader: { contains: filters.trader.trim(), mode: 'insensitive' } } : {}),
        ...(filters?.book && filters.book !== 'ALL' ? { book: filters.book } : {}),
      },
      orderBy: { tradeTimestamp: 'desc' },
    });
    return rows.map((r: PrismaTrade) => this.toDto(r));
  }

  async createTrade(
    rawInput: unknown,
    user: RequestUser,
    correlationId?: string,
  ): Promise<Trade> {
    const log = withCorrelation(correlationId);
    assertRoleCanMutate(user);

    const parsed = createTradeSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input: CreateTradeInput = parsed.data;
    validateBookAccess(user, input.book);

    const totalCount = await this.prisma.trade.count();
    const nextTradeId = `TRD-${100001 + totalCount}`;

    const created = await this.prisma.trade.create({
      data: {
        tradeId: nextTradeId,
        symbol: input.symbol,
        side: input.side,
        quantity: input.quantity,
        price: input.price.toFixed(4),
        trader: user.traderCode,
        book: input.book,
        counterparty: input.counterparty,
        tradeTimestamp: new Date(),
        status: TradeStatus.ACTIVE,
      },
    });

    const dto = this.toDto(created);
    await this.auditQueue.add('record-audit', {
      tradeId: dto.tradeId,
      action: 'CREATED',
      changes: { created: dto },
      performedBy: user.traderCode,
      correlationId,
    });
    await this.publishEvent({
      type: 'TRADE_CREATED',
      correlationId,
      timestamp: new Date().toISOString(),
      trade: dto,
    });

    log.info({ tradeId: dto.tradeId, symbol: dto.symbol }, 'Created trade');
    return dto;
  }

  async amendTrade(
    tradeId: string,
    rawInput: unknown,
    user: RequestUser,
    correlationId?: string,
  ): Promise<Trade> {
    const log = withCorrelation(correlationId);
    assertRoleCanMutate(user);

    const parsed = amendTradeSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input: AmendTradeInput = parsed.data;

    const existing = await this.prisma.trade.findUnique({ where: { tradeId } });
    if (!existing) {
      throw new NotFoundException(`Trade ${tradeId} not found`);
    }

    try {
      assertCanAmendTrade(existing.status);
    } catch {
      throw new ConflictException(`Cannot amend trade ${tradeId} because its status is CANCELLED`);
    }

    const targetBook = input.book ?? existing.book;
    validateBookAccess(user, targetBook);
    validateBookAccess(user, existing.book);

    const updated = await this.prisma.trade.update({
      where: { tradeId },
      data: {
        ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
        ...(input.price !== undefined ? { price: input.price.toFixed(4) } : {}),
        ...(input.book !== undefined ? { book: input.book } : {}),
        ...(input.counterparty !== undefined ? { counterparty: input.counterparty } : {}),
      },
    });

    const dto = this.toDto(updated);
    await this.auditQueue.add('record-audit', {
      tradeId: dto.tradeId,
      action: 'AMENDED',
      changes: {
        before: this.toDto(existing),
        after: dto,
      },
      performedBy: user.traderCode,
      correlationId,
    });
    await this.publishEvent({
      type: 'TRADE_AMENDED',
      correlationId,
      timestamp: new Date().toISOString(),
      trade: dto,
    });

    log.info({ tradeId: dto.tradeId }, 'Amended trade');
    return dto;
  }

  async cancelTrade(
    tradeId: string,
    user: RequestUser,
    correlationId?: string,
  ): Promise<Trade> {
    const log = withCorrelation(correlationId);
    assertRoleCanMutate(user);

    const existing = await this.prisma.trade.findUnique({ where: { tradeId } });
    if (!existing) {
      throw new NotFoundException(`Trade ${tradeId} not found`);
    }

    validateBookAccess(user, existing.book);

    const transition = await this.prisma.trade.updateMany({
      where: { tradeId, status: TradeStatus.ACTIVE },
      data: { status: TradeStatus.CANCELLED },
    });
    if (transition.count === 0) {
      throw new ConflictException(`Trade ${tradeId} is already CANCELLED`);
    }

    const cancelled = await this.prisma.trade.findUniqueOrThrow({ where: { tradeId } });

    const dto = this.toDto(cancelled);
    await this.auditQueue.add('record-audit', {
      tradeId: dto.tradeId,
      action: 'CANCELLED',
      changes: { status: { old: 'ACTIVE', new: 'CANCELLED' } },
      performedBy: user.traderCode,
      correlationId,
    });
    await this.publishEvent({
      type: 'TRADE_CANCELLED',
      correlationId,
      timestamp: new Date().toISOString(),
      trade: dto,
    });

    log.info({ tradeId: dto.tradeId }, 'Cancelled trade');
    return dto;
  }

  async getAuditLogs(tradeId: string) {
    return this.prisma.tradeAuditLog.findMany({
      where: { tradeId },
      orderBy: { performedAt: 'desc' },
    });
  }
}

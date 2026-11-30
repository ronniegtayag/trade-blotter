import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { DeskRole } from '@prisma/client';
import { FastifyReply, FastifyRequest } from 'fastify';
import { CurrentUser } from '../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../core/auth/decorators/roles.decorator';
import { RequestUser } from '../../core/auth/auth.types';
import { RedisService } from '../../infra/redis/redis.module';
import { TradesService } from './trades.service';
import { BLOTTER_PUBSUB_CHANNEL } from './trades.constants';

@Controller('api/trades')
export class TradesController {
  constructor(
    private readonly tradesService: TradesService,
    private readonly redis: RedisService,
  ) {}

  private getCorrelationId(req: FastifyRequest): string | undefined {
    const id = (req as unknown as Record<string, unknown>).correlationId;
    return typeof id === 'string' ? id : undefined;
  }

  @Get()
  async findAll(
    @Query('status') status?: string,
    @Query('side') side?: string,
    @Query('symbol') symbol?: string,
    @Query('trader') trader?: string,
    @Query('book') book?: string,
  ) {
    return this.tradesService.listTrades({ status, side, symbol, trader, book });
  }

  @Get('stream')
  async stream(
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const connectionKey = `sse:connections:${user.id}`;
    const connectionCount = await this.redis.publisher.incr(connectionKey);
    if (connectionCount === 1) {
      await this.redis.publisher.expire(connectionKey, 3_600);
    }
    if (connectionCount > 5) {
      await this.redis.publisher.decr(connectionKey);
      reply.status(429).send({ message: 'Maximum concurrent SSE connections exceeded' });
      return;
    }

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    reply.raw.write(': connected\n\n');

    const subscriber = this.redis.subscriber.duplicate();
    await subscriber.subscribe(BLOTTER_PUBSUB_CHANNEL);

    const onMessage = (channel: string, message: string) => {
      if (channel === BLOTTER_PUBSUB_CHANNEL) {
        reply.raw.write(`event: trade-update\ndata: ${message}\n\n`);
      }
    };
    subscriber.on('message', onMessage);

    const heartbeat = setInterval(() => {
      reply.raw.write(': heartbeat\n\n');
    }, 15_000);

    req.raw.on('close', () => {
      clearInterval(heartbeat);
      subscriber.off('message', onMessage);
      void this.redis.publisher.decr(connectionKey);
      void subscriber
        .unsubscribe(BLOTTER_PUBSUB_CHANNEL)
        .finally(() => subscriber.quit().catch(() => undefined));
    });
  }

  @Get(':tradeId/audit')
  async audit(@Param('tradeId') tradeId: string) {
    return this.tradesService.getAuditLogs(tradeId);
  }

  @Roles(DeskRole.TRADER, DeskRole.ADMIN)
  @Throttle({ writes: { limit: 30, ttl: 60_000 } })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() body: unknown,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ) {
    return this.tradesService.createTrade(body, user, this.getCorrelationId(req));
  }

  @Roles(DeskRole.TRADER, DeskRole.ADMIN)
  @Throttle({ writes: { limit: 30, ttl: 60_000 } })
  @Patch(':tradeId')
  async amend(
    @Param('tradeId') tradeId: string,
    @Body() body: unknown,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ) {
    return this.tradesService.amendTrade(tradeId, body, user, this.getCorrelationId(req));
  }

  @Roles(DeskRole.TRADER, DeskRole.ADMIN)
  @Throttle({ writes: { limit: 30, ttl: 60_000 } })
  @Post(':tradeId/cancel')
  async cancel(
    @Param('tradeId') tradeId: string,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ) {
    return this.tradesService.cancelTrade(tradeId, user, this.getCorrelationId(req));
  }
}

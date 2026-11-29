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
import { FastifyReply, FastifyRequest } from 'fastify';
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
  async stream(@Req() req: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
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
      void subscriber.unsubscribe(BLOTTER_PUBSUB_CHANNEL).finally(() => subscriber.quit());
    });
  }

  @Get(':tradeId/audit')
  async audit(@Param('tradeId') tradeId: string) {
    return this.tradesService.getAuditLogs(tradeId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() body: unknown, @Req() req: FastifyRequest) {
    return this.tradesService.createTrade(body, this.getCorrelationId(req));
  }

  @Patch(':tradeId')
  async amend(
    @Param('tradeId') tradeId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    return this.tradesService.amendTrade(tradeId, body, this.getCorrelationId(req));
  }

  @Post(':tradeId/cancel')
  async cancel(@Param('tradeId') tradeId: string, @Req() req: FastifyRequest) {
    return this.tradesService.cancelTrade(tradeId, this.getCorrelationId(req));
  }
}

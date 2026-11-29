import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { env } from '../../core/config/env.schema';
import { TradesController } from './trades.controller';
import { TradesService } from './trades.service';
import { TradesSeedService } from './trades.seed.service';
import { AuditProcessor } from './queue/audit.processor';
import { TRADE_AUDIT_QUEUE } from './trades.constants';

@Module({
  imports: [
    BullModule.forRoot({
      connection: { url: env.REDIS_URL },
    }),
    BullModule.registerQueue({
      name: TRADE_AUDIT_QUEUE,
    }),
  ],
  controllers: [TradesController],
  providers: [TradesService, TradesSeedService, AuditProcessor],
  exports: [TradesService],
})
export class TradesModule {}

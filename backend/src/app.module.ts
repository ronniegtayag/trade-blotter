import { Module } from '@nestjs/common';
import { HealthModule } from './core/health/health.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { RedisModule } from './infra/redis/redis.module';
import { TradesModule } from './modules/trades/trades.module';

@Module({
  imports: [PrismaModule, RedisModule, HealthModule, TradesModule],
})
export class AppModule {}

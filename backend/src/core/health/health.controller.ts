import { Controller, Get, HttpCode, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.module';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  async check() {
    let dbOk = false;
    let redisOk = false;

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {
      dbOk = false;
    }

    try {
      const pong = await this.redis.publisher.ping();
      redisOk = pong === 'PONG';
    } catch {
      redisOk = false;
    }

    if (!dbOk || !redisOk) {
      throw new ServiceUnavailableException({
        status: 'degraded',
        postgres: dbOk ? 'up' : 'down',
        redis: redisOk ? 'up' : 'down',
        timestamp: new Date().toISOString(),
      });
    }

    return {
      status: 'ok',
      postgres: 'up',
      redis: 'up',
      timestamp: new Date().toISOString(),
    };
  }
}

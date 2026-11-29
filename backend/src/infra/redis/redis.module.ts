import { Global, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { env } from '../../core/config/env.schema';

@Injectable()
export class RedisService implements OnModuleDestroy {
  public readonly publisher: Redis;
  public readonly subscriber: Redis;

  constructor() {
    this.publisher = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
    this.subscriber = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([this.publisher.quit(), this.subscriber.quit()]);
  }
}

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}

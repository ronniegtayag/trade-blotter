import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../../src/app.module';
import { env } from '../../src/core/config/env.schema';

export async function createIntegrationApp(): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: false }),
  );

  await app.register(fastifyCookie);
  await app.register(helmet, { global: true });

  app.enableCors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-correlation-id', 'x-request-id'],
  });

  const fastify = app.getHttpAdapter().getInstance();
  fastify.addHook('onRequest', async (req, reply) => {
    const headerId = req.headers['x-correlation-id'] ?? req.headers['x-request-id'];
    const correlationId =
      typeof headerId === 'string' && headerId.trim().length > 0
        ? headerId.trim()
        : randomUUID();
    (req as unknown as Record<string, unknown>).correlationId = correlationId;
    reply.header('x-correlation-id', correlationId);
  });

  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
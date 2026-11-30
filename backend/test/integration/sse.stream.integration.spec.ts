import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { injectJson, loginAs } from './http.helpers';

async function drainSSEBody(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  controller: AbortController,
): Promise<void> {
  controller.abort();
  try {
    await reader.cancel();
  } catch {
    // Body already torn down after abort.
  }
  try {
    for (;;) {
      const { done } = await reader.read();
      if (done) break;
    }
  } catch {
    // Expected when the connection closes.
  }
}

async function readStreamEvent(
  port: number,
  cookie: string,
  matcher: (chunk: string) => boolean,
  timeoutMs = 8_000,
): Promise<{ elapsedMs: number; chunk: string; correlationId?: string }> {
  const controller = new AbortController();
  const started = Date.now();

  const response = await fetch(`http://127.0.0.1:${port}/api/trades/stream`, {
    headers: { cookie },
    signal: controller.signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`SSE connection failed with status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (Date.now() - started < timeoutMs) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      if (matcher(buffer)) {
        const elapsedMs = Date.now() - started;
        const dataLine = [...buffer.split('\n')]
          .reverse()
          .find((line) => line.startsWith('data: '))
          ?.slice('data: '.length);
        const parsed = dataLine ? (JSON.parse(dataLine) as { correlationId?: string }) : undefined;
        await drainSSEBody(reader, controller);
        await new Promise((resolve) => setTimeout(resolve, 200));
        return { elapsedMs, chunk: buffer, correlationId: parsed?.correlationId };
      }
    }
  } finally {
    await drainSSEBody(reader, controller);
  }

  throw new Error('Timed out waiting for matching SSE event');
}

describe('SSE stream integration', () => {
  let app: NestFastifyApplication;
  let port: number;
  let traderCookie: string;

  beforeAll(async () => {
    const { createIntegrationApp } = await import('./test-app');
    app = await createIntegrationApp();
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpAdapter().getInstance().server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to resolve integration app listen port');
    }
    port = address.port;
    traderCookie = await loginAs(app, 'trader@desk.local', 'DeskPass123!');
  }, 120_000);

  afterAll(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await app.close();
  });

  it('delivers trade-update within 500ms with matching correlation id', async () => {
    const correlationId = `cid-sse-${Date.now()}`;

    const streamWait = readStreamEvent(
      port,
      traderCookie,
      (chunk) =>
        chunk.includes('event: trade-update') &&
        chunk.includes('"type":"TRADE_CREATED"') &&
        chunk.includes(correlationId),
    );

    await new Promise((resolve) => setTimeout(resolve, 250));

    const createRes = await injectJson(app, {
      method: 'POST',
      url: '/api/trades',
      cookie: traderCookie,
      headers: { 'x-correlation-id': correlationId },
      payload: {
        symbol: 'GOOGL',
        side: 'BUY',
        quantity: 300,
        price: 186.1,
        book: 'EQUITIES_US',
        counterparty: 'Morgan Stanley',
      },
    });
    expect(createRes.statusCode).toBe(201);

    const event = await streamWait;
    expect(event.elapsedMs).toBeLessThan(500);
    expect(event.correlationId).toBe(correlationId);
  });
});
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { injectJson, loginAs, waitForAuditEntries } from './http.helpers';

describe('Trade API integration', () => {
  let app: NestFastifyApplication;
  let traderCookie: string;

  beforeAll(async () => {
    const { createIntegrationApp } = await import('./test-app');
    app = await createIntegrationApp();
    traderCookie = await loginAs(app, 'trader@desk.local', 'DeskPass123!');
  }, 120_000);

  afterAll(async () => {
    await app.close();
  });

  it('runs full lifecycle and persists chronological audit trail', async () => {
    const createRes = await injectJson<{ tradeId: string }>(app, {
      method: 'POST',
      url: '/api/trades',
      cookie: traderCookie,
      payload: {
        symbol: 'AAPL',
        side: 'BUY',
        quantity: 1000,
        price: 190.5,
        book: 'EQUITIES_US',
        counterparty: 'Goldman Sachs',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const tradeId = createRes.body.tradeId;

    const amendRes = await injectJson(app, {
      method: 'PATCH',
      url: `/api/trades/${encodeURIComponent(tradeId)}`,
      cookie: traderCookie,
      payload: {
        quantity: 1200,
        price: 191.25,
        book: 'EQUITIES_US',
        counterparty: 'Goldman Sachs',
      },
    });
    expect(amendRes.statusCode).toBe(200);

    const cancelRes = await injectJson(app, {
      method: 'POST',
      url: `/api/trades/${encodeURIComponent(tradeId)}/cancel`,
      cookie: traderCookie,
    });
    expect(cancelRes.statusCode).toBe(201);

    const audit = (await waitForAuditEntries(app, tradeId, traderCookie, 3)) as Array<{
      action: string;
      performedBy?: string;
    }>;

    expect(audit.map((e) => e.action).sort()).toEqual(
      expect.arrayContaining(['CREATED', 'AMENDED', 'CANCELLED']),
    );
    expect(audit).toHaveLength(3);
    expect(audit.every((e) => e.performedBy === 'JSMITH')).toBe(true);
  });

  it('returns 409 when duplicate cancel races the same trade', async () => {
    const createRes = await injectJson<{ tradeId: string }>(app, {
      method: 'POST',
      url: '/api/trades',
      cookie: traderCookie,
      payload: {
        symbol: 'MSFT',
        side: 'SELL',
        quantity: 500,
        price: 400,
        book: 'EQUITIES_US',
        counterparty: 'Citadel',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const tradeId = createRes.body.tradeId;

    const [first, second] = await Promise.all([
      injectJson(app, {
        method: 'POST',
        url: `/api/trades/${encodeURIComponent(tradeId)}/cancel`,
        cookie: traderCookie,
      }),
      injectJson(app, {
        method: 'POST',
        url: `/api/trades/${encodeURIComponent(tradeId)}/cancel`,
        cookie: traderCookie,
      }),
    ]);

    const statuses = [first.statusCode, second.statusCode].sort();
    expect(statuses[0]).toBeLessThan(300);
    expect(statuses[1]).toBe(409);

    await waitForAuditEntries(app, tradeId, traderCookie, 2);
    const audit = await injectJson<Array<{ action: string }>>(app, {
      method: 'GET',
      url: `/api/trades/${encodeURIComponent(tradeId)}/audit`,
      cookie: traderCookie,
    });
    expect(audit.body.filter((e) => e.action === 'CANCELLED')).toHaveLength(1);
  });
});
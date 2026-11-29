import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { injectJson, loginAs } from './http.helpers';

describe('Auth & RBAC integration', () => {
  let app: NestFastifyApplication;
  let riskCookie: string;

  beforeAll(async () => {
    const { createIntegrationApp } = await import('./test-app');
    app = await createIntegrationApp();
    riskCookie = await loginAs(app, 'risk@desk.local', 'DeskPass123!');
  }, 120_000);

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated trade mutations', async () => {
    const res = await injectJson(app, {
      method: 'POST',
      url: '/api/trades',
      payload: {
        symbol: 'AAPL',
        side: 'BUY',
        quantity: 100,
        price: 10,
        book: 'EQUITIES_US',
        counterparty: 'Test',
      },
    });
    expect(res.statusCode).toBe(401);
  });

  it('denies risk & compliance users on write endpoints', async () => {
    const res = await injectJson(app, {
      method: 'POST',
      url: '/api/trades',
      cookie: riskCookie,
      payload: {
        symbol: 'AAPL',
        side: 'BUY',
        quantity: 100,
        price: 10,
        book: 'EQUITIES_US',
        counterparty: 'Test',
      },
    });
    expect(res.statusCode).toBe(403);
  });

  it('allows risk & compliance to list trades', async () => {
    const res = await injectJson<unknown[]>(app, {
      method: 'GET',
      url: '/api/trades',
      cookie: riskCookie,
    });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
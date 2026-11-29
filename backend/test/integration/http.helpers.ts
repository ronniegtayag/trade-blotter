import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { LightMyRequestResponse } from 'fastify';

export function sessionCookie(res: LightMyRequestResponse): string {
  const header = res.headers['set-cookie'];
  if (!header) {
    throw new Error('Expected Set-Cookie on auth response');
  }
  const parts = Array.isArray(header) ? header : [header];
  return parts
    .map((line) => line.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

export async function loginAs(
  app: NestFastifyApplication,
  email: string,
  password: string,
): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email, password },
  });
  if (res.statusCode !== 200) {
    throw new Error(`Login failed with status ${res.statusCode}: ${res.payload}`);
  }
  return sessionCookie(res);
}

export async function injectJson<T = unknown>(
  app: NestFastifyApplication,
  options: {
    method: string;
    url: string;
    payload?: unknown;
    cookie?: string;
    headers?: Record<string, string>;
  },
): Promise<{ statusCode: number; body: T }> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.cookie) {
    headers.cookie = options.cookie;
  }
  if (options.payload !== undefined) {
    headers['content-type'] = 'application/json';
  }

  const res = await app.inject({
    method: options.method as 'GET',
    url: options.url,
    payload: options.payload,
    headers,
  });

  const body = res.payload ? (JSON.parse(res.payload) as T) : (undefined as T);
  return { statusCode: res.statusCode, body };
}

export async function waitForAuditEntries(
  app: NestFastifyApplication,
  tradeId: string,
  cookie: string,
  minCount: number,
  timeoutMs = 8_000,
): Promise<unknown[]> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { statusCode, body } = await injectJson<unknown[]>(app, {
      method: 'GET',
      url: `/api/trades/${encodeURIComponent(tradeId)}/audit`,
      cookie,
    });
    if (statusCode === 200 && Array.isArray(body) && body.length >= minCount) {
      return body;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Timed out waiting for ${minCount} audit entries on ${tradeId}`);
}
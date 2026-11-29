import { clientEnv } from '../config/env';

function createCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const correlationId = createCorrelationId();
  const headers: Record<string, string> = {
    'x-correlation-id': correlationId,
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body != null) {
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(`${clientEnv.NEXT_PUBLIC_API_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(errorBody?.message ?? `Request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

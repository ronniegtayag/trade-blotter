import { clientEnv } from '../config/env';
import { useAuthStore } from '@/features/auth/store/use-auth-store';

type ApiRequestOptions = RequestInit & {
  skipAuthRedirect?: boolean;
};

function createCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function apiRequest<T>(path: string, init?: ApiRequestOptions): Promise<T> {
  const correlationId = createCorrelationId();
  const headers: Record<string, string> = {
    'x-correlation-id': correlationId,
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body != null) {
    headers['Content-Type'] = 'application/json';
  }

  const { skipAuthRedirect, ...requestInit } = init ?? {};
  const response = await fetch(`${clientEnv.NEXT_PUBLIC_API_URL}${path}`, {
    ...requestInit,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRedirect) {
    useAuthStore.getState().clear();
    if (typeof window !== 'undefined') {
      const next = encodeURIComponent(window.location.pathname);
      window.location.href = `/login?next=${next}`;
    }
    throw new Error('Unauthorized');
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(errorBody?.message ?? `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

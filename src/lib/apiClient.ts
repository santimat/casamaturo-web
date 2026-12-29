import { ApiHttpError, ApiNetworkError, ApiTimeoutError, InvalidResponseError, isRequestCancelled } from '@/lib/apiError';

const baseURL = import.meta.env.PUBLIC_API_URL;
const DEFAULT_TIMEOUT_MS = 10_000;

if (!baseURL) {
  console.warn('PUBLIC_API_URL no está definida en .env: las peticiones al back van a fallar.');
}

function buildUrl(path: string, params?: Record<string, unknown>): string {
  const base = (baseURL ?? '').replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const raw = `${base}${cleanPath}`;
  const url = /^https?:\/\//i.test(raw)
    ? new URL(raw)
    : new URL(raw, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export interface ApiGetOptions {
  params?: Record<string, unknown>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/** Lightweight native fetch client for the public bikes API (replaces axios) */
export const api = {
  async get(path: string, { params, signal, timeoutMs = DEFAULT_TIMEOUT_MS }: ApiGetOptions = {}): Promise<{ data: unknown }> {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const controller = new AbortController();
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    let response: Response;
    try {
      response = await fetch(buildUrl(path, params), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
    } catch (error) {
      if (timedOut) throw new ApiTimeoutError(path);
      if (signal?.aborted || isRequestCancelled(error)) {
        throw new DOMException('Aborted', 'AbortError');
      }
      throw new ApiNetworkError(path, error);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }

    if (!response.ok) {
      throw new ApiHttpError(response.status, path);
    }

    try {
      const data: unknown = await response.json();
      return { data };
    } catch (error) {
      throw new InvalidResponseError(path, error);
    }
  },
};

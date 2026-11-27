// One place for every request to the glyfa API: base URL, JSON, auth header,
// language, timeouts, and turning HTTP failures into errors screens understand.

import { API_TIMEOUT_MS, API_URL } from '@/config';
import { notifySessionExpired, readStoredSession } from '@/session/sessionStore';

/** A failed request. `code` is the backend's error code when it sends one. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly details: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** No response at all (offline, DNS, CORS) or the request took too long. */
export class NetworkError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut = false) {
    super(message);
    this.name = 'NetworkError';
    this.timedOut = timedOut;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON, unless it's FormData (file uploads). */
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Skip the Authorization header, e.g. for sign-in requests. */
  anonymous?: boolean;
}

function savedLanguage() {
  try {
    return window.localStorage.getItem('glyfa.language') ?? 'en';
  } catch {
    return 'en';
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, timeoutMs = API_TIMEOUT_MS, anonymous = false } = options;

  // Abort on timeout, or when the caller's own signal aborts.
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort('timeout'), timeoutMs);
  signal?.addEventListener('abort', () => controller.abort(signal.reason), { once: true });

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': savedLanguage(),
  };
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  const session = anonymous ? null : readStoredSession();
  if (session) headers.Authorization = `Bearer ${session.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: controller.signal,
      // Sends cookies too, in case the backend uses cookie sessions.
      credentials: 'include',
    });
  } catch (error) {
    const timedOut = controller.signal.reason === 'timeout';
    throw new NetworkError(timedOut ? 'The request timed out' : 'Could not reach the server', timedOut);
  } finally {
    window.clearTimeout(timer);
  }

  const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && session) notifySessionExpired();

    // Expected error body (to confirm with the backend): { error: { code, message, details? } }
    const error = (payload as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new HttpError(
      response.status,
      error?.message ?? `Request failed with status ${response.status}`,
      error?.code,
      error?.details,
    );
  }

  return payload as T;
}

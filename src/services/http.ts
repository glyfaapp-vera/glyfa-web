// every glyfa API request goes through apiRequest

import { API_TIMEOUT_MS, API_URL } from '@/config';
import { refreshSession } from '@/session/refreshSession';
import { notifySessionExpired, readStoredSession } from '@/session/sessionStore';

/** code is the backend's error name, details is its `data` */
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

/** no response (offline, DNS, CORS) or timed out */
export class NetworkError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut = false) {
    super(message);
    this.name = 'NetworkError';
    this.timedOut = timedOut;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON or FormData for uploads */
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** no Authorization header, for calls made before there's a session */
  anonymous?: boolean;
  /** extra headers, e.g. Idempotency-Key or the customer booking's X-Booking-Token */
  headers?: Record<string, string>;
}

function savedLanguage() {
  try {
    return window.localStorage.getItem('glyfa.language') ?? 'en';
  } catch {
    return 'en';
  }
}

interface RawResponse {
  status: number;
  ok: boolean;
  payload: unknown;
  /** the access token this request was sent with, if any */
  token: string | null;
}

async function send(path: string, options: RequestOptions): Promise<RawResponse> {
  const { method = 'GET', body, signal, timeoutMs = API_TIMEOUT_MS, anonymous = false, headers: extraHeaders } = options;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort('timeout'), timeoutMs);
  signal?.addEventListener('abort', () => controller.abort(signal.reason), { once: true });

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': savedLanguage(),
    ...extraHeaders,
  };
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  const token = anonymous ? null : (readStoredSession()?.token ?? null);
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: controller.signal,
      // in case the backend goes with cookie sessions
      credentials: 'include',
    });
  } catch {
    const timedOut = controller.signal.reason === 'timeout';
    throw new NetworkError(timedOut ? 'The request timed out' : 'Could not reach the server', timedOut);
  } finally {
    window.clearTimeout(timer);
  }

  const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  return { status: response.status, ok: response.ok, payload, token };
}

/**
 * after a 401 on a signed-in request: swap the refresh token for a new access token.
 * true means retry the request; false means the session has ended (and has been cleared)
 */
async function recoverSession(staleToken: string): Promise<boolean> {
  let refreshed: boolean;
  try {
    refreshed = await refreshSession(staleToken);
  } catch {
    // couldn't reach the server to refresh; keep the session, report it as a network problem
    throw new NetworkError('Could not reach the server');
  }
  if (!refreshed) notifySessionExpired();
  return refreshed;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let result = await send(path, options);

  // access tokens are short-lived: refresh once and try again
  if (result.status === 401 && result.token) {
    if (!(await recoverSession(result.token))) throw toHttpError(result.status, result.payload);
    result = await send(path, options);
    if (result.status === 401 && result.token) notifySessionExpired();
  }

  if (!result.ok) throw toHttpError(result.status, result.payload);
  return unwrap<T>(result.payload);
}

// backend wraps everything as { success, message, data }, callers only get data
function unwrap<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

interface ErrorBody {
  /** error name, or a nested error object */
  error?: string | { code?: string; message?: string; details?: unknown };
  /** list when it's validation errors */
  message?: string | string[];
  /** attemptsLeft, lockedUntil, resendAvailableAt etc */
  data?: unknown;
}

function toHttpError(status: number, payload: unknown): HttpError {
  const body = (payload ?? {}) as ErrorBody;
  const nested = typeof body.error === 'object' ? body.error : undefined;
  const message = Array.isArray(body.message) ? body.message.join('. ') : body.message ?? nested?.message;
  const code = typeof body.error === 'string' ? body.error : nested?.code;
  return new HttpError(status, message ?? `Request failed with status ${status}`, code, body.data ?? nested?.details);
}

/** 0 to 1 */
export type UploadProgress = (fraction: number) => void;

function uploadOnce<T>(
  path: string,
  form: FormData,
  {
    onProgress,
    timeoutMs = 60_000,
    method = 'POST',
  }: { onProgress?: UploadProgress; timeoutMs?: number; method?: 'POST' | 'PUT' } = {},
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_URL}${path}`);
    xhr.timeout = timeoutMs;
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('Accept-Language', savedLanguage());
    const token = readStoredSession()?.token ?? null;
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress?.(event.loaded / event.total);
    };
    xhr.onerror = () => reject(new NetworkError('Could not reach the server'));
    xhr.ontimeout = () => reject(new NetworkError('The request timed out', true));
    xhr.onload = () => {
      let payload: unknown = null;
      try {
        payload = xhr.status === 204 ? null : JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve(unwrap<T>(payload));
        return;
      }
      if (xhr.status === 401 && token) {
        reject(new StaleTokenError(token, toHttpError(xhr.status, payload)));
        return;
      }
      reject(toHttpError(xhr.status, payload));
    };

    xhr.send(form);
  });
}

class StaleTokenError extends Error {
  constructor(
    readonly token: string,
    readonly cause: HttpError,
  ) {
    super('stale token');
  }
}

// XHR because fetch can't report upload progress. otherwise behaves like apiRequest,
// including one refresh-and-retry when the access token has expired
export async function uploadWithProgress<T>(path: string, form: FormData, options: Parameters<typeof uploadOnce>[2] = {}): Promise<T> {
  try {
    return await uploadOnce<T>(path, form, options);
  } catch (error) {
    if (!(error instanceof StaleTokenError)) throw error;
    if (!(await recoverSession(error.token))) throw error.cause;
    try {
      return await uploadOnce<T>(path, form, options);
    } catch (retryError) {
      if (!(retryError instanceof StaleTokenError)) throw retryError;
      notifySessionExpired();
      throw retryError.cause;
    }
  }
}

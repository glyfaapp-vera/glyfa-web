// every glyfa API request goes through apiRequest

import { API_TIMEOUT_MS, API_URL } from '@/config';
import { notifySessionExpired, readStoredSession } from '@/session/sessionStore';

/** code is the backend's error code, if it sent one */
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

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON or FormData for uploads */
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** no Authorization header, for calls made before there's a session */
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

  // abort on timeout or when the caller's signal aborts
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
      // in case the backend goes with cookie sessions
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

    // TODO(backend): confirm error body shape { error: { code, message, details? } }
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

/** 0 to 1 */
export type UploadProgress = (fraction: number) => void;

/**
 * POSTs a file and reports upload progress. fetch can't report upload progress, so this
 * uses XMLHttpRequest. Same headers, session handling and errors as apiRequest.
 */
export function uploadWithProgress<T>(
  path: string,
  form: FormData,
  { onProgress, timeoutMs = 60_000 }: { onProgress?: UploadProgress; timeoutMs?: number } = {},
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}${path}`);
    xhr.timeout = timeoutMs;
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('Accept-Language', savedLanguage());
    const session = readStoredSession();
    if (session) xhr.setRequestHeader('Authorization', `Bearer ${session.token}`);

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
        resolve(payload as T);
        return;
      }
      if (xhr.status === 401 && session) notifySessionExpired();
      const error = (payload as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
      reject(
        new HttpError(xhr.status, error?.message ?? `Request failed with status ${xhr.status}`, error?.code, error?.details),
      );
    };

    xhr.send(form);
  });
}

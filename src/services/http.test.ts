import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onSessionExpired, readStoredSession, writeStoredSession } from '@/session/sessionStore';
import { apiRequest, HttpError, NetworkError } from './http';

function jsonResponse(status: number, body: unknown) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

function lastRequest() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, init, headers: init.headers as Record<string, string> };
}

describe('apiRequest', () => {
  it('sends JSON and returns the parsed body', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true }));
    await expect(apiRequest('/auth/signup', { method: 'POST', body: { phone: '+234' } })).resolves.toEqual({ ok: true });

    const { url, init, headers } = lastRequest();
    expect(url).toBe('/auth/signup');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"phone":"+234"}');
    expect(headers['Content-Type']).toBe('application/json');
    expect(init.credentials).toBe('include');
  });

  it('sends the saved language, English by default', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    await apiRequest('/x');
    expect(lastRequest().headers['Accept-Language']).toBe('en');

    window.localStorage.setItem('glyfa.language', 'yo');
    await apiRequest('/x');
    expect(lastRequest().headers['Accept-Language']).toBe('yo');
  });

  it('adds the session token, except on anonymous requests', async () => {
    writeStoredSession({ token: 'abc', user: { displayName: 'Ngozi' } });
    fetchMock.mockResolvedValue(jsonResponse(200, {}));

    await apiRequest('/auth/sessions');
    expect(lastRequest().headers.Authorization).toBe('Bearer abc');

    await apiRequest('/auth/signin/otp', { anonymous: true });
    expect(lastRequest().headers.Authorization).toBeUndefined();
  });

  it('sends file uploads as form data, without a JSON content type', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { fileId: 'f1' }));
    const form = new FormData();
    form.append('file', new File(['x'], 'id.jpg'));
    await apiRequest('/recovery/uploads', { method: 'POST', body: form });
    expect(lastRequest().init.body).toBe(form);
    expect(lastRequest().headers['Content-Type']).toBeUndefined();
  });

  it('returns null for 204 No Content', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(apiRequest('/auth/signout', { method: 'POST' })).resolves.toBeNull();
  });

  it('turns the backend error body into an HttpError with its code', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { error: { code: 'PHONE_NOT_FOUND', message: 'No account', details: { field: 'phone' } } }),
    );
    const error = await apiRequest('/auth/signin/otp').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 404, code: 'PHONE_NOT_FOUND', message: 'No account', details: { field: 'phone' } });
  });

  it('returns only `data` from the backend envelope', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true, message: 'Done', data: { id: 'b1' } }));
    await expect(apiRequest('/business/profile')).resolves.toEqual({ id: 'b1' });
  });

  it('reads the backend error envelope: message, error name and data', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(429, {
        success: false,
        statusCode: 429,
        error: 'Too Many Requests',
        message: 'Wait before requesting another sign-in code',
        data: { resendAvailableAt: '2026-12-02T10:01:00.000Z' },
      }),
    );
    await expect(apiRequest('/auth/signin/phone/initiate')).rejects.toMatchObject({
      status: 429,
      code: 'Too Many Requests',
      message: 'Wait before requesting another sign-in code',
      details: { resendAvailableAt: '2026-12-02T10:01:00.000Z' },
    });
  });

  it('joins a list of validation messages', async () => {
    fetchMock.mockResolvedValue(jsonResponse(400, { statusCode: 400, error: 'ValidationError', message: ['a', 'b'] }));
    await expect(apiRequest('/x')).rejects.toMatchObject({ message: 'a. b', code: 'ValidationError' });
  });

  it('still fails clearly when the error body is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('Bad gateway', { status: 502 }));
    await expect(apiRequest('/x')).rejects.toMatchObject({ status: 502, code: undefined });
  });

  it('signs the user out on a 401 when they were signed in', async () => {
    writeStoredSession({ token: 'old', user: { displayName: 'Ngozi' } });
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    fetchMock.mockResolvedValue(jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }));

    await expect(apiRequest('/auth/sessions')).rejects.toBeInstanceOf(HttpError);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(readStoredSession()).toBeNull();
    unsubscribe();
  });

  it('does not sign anyone out on a 401 from an anonymous request', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    fetchMock.mockResolvedValue(jsonResponse(401, {}));
    await expect(apiRequest('/x', { anonymous: true })).rejects.toBeInstanceOf(HttpError);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('reports a NetworkError when the server cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const error = await apiRequest('/x').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as NetworkError).timedOut).toBe(false);
  });

  it('gives up after the timeout', async () => {
    vi.useFakeTimers();
    // hangs until aborted
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const pending = apiRequest('/x', { timeoutMs: 5000 }).catch((caught: unknown) => caught);
    await vi.advanceTimersByTimeAsync(5000);
    const error = await pending;
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as NetworkError).timedOut).toBe(true);
  });
});

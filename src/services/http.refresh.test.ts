import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onSessionExpired, readStoredSession, writeStoredSession } from '@/session/sessionStore';
import { apiRequest, HttpError, NetworkError } from './http';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const expired = () => jsonResponse(401, { statusCode: 401, message: 'Unauthorized' });
const refreshed = (n: number) =>
  jsonResponse(200, { success: true, data: { accessToken: `access-${n}`, refreshToken: `refresh-${n}`, expiresIn: 900, sessionId: 's1' } });

let fetchMock: ReturnType<typeof vi.fn>;

const calls = () => fetchMock.mock.calls.map(([url, init]) => ({ url: url as string, init: init as RequestInit }));
const authOf = (init: RequestInit) => (init.headers as Record<string, string>).Authorization;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  writeStoredSession({ token: 'access-0', refreshToken: 'refresh-0', sessionId: 's1', user: { displayName: 'Ngozi' } });
});

describe('expired access tokens', () => {
  it('refreshes once and retries the request with the new token', async () => {
    fetchMock
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(refreshed(1))
      .mockResolvedValueOnce(jsonResponse(200, { success: true, data: { ok: true } }));

    await expect(apiRequest('/business/profile')).resolves.toEqual({ ok: true });

    const [first, refresh, retry] = calls();
    expect(authOf(first!.init)).toBe('Bearer access-0');
    expect(refresh!.url).toBe('/auth/token/refresh');
    expect(refresh!.init.body).toBe('{"refreshToken":"refresh-0"}');
    expect(authOf(retry!.init)).toBe('Bearer access-1');
    expect(readStoredSession()).toMatchObject({ token: 'access-1', refreshToken: 'refresh-1', user: { displayName: 'Ngozi' } });
  });

  it('signs out when the refresh token is turned down', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    fetchMock.mockResolvedValueOnce(expired()).mockResolvedValueOnce(jsonResponse(401, { message: 'Refresh token reused' }));

    await expect(apiRequest('/business/profile')).rejects.toBeInstanceOf(HttpError);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(readStoredSession()).toBeNull();
    unsubscribe();
  });

  it('signs out when the retry is still unauthorised', async () => {
    fetchMock.mockResolvedValueOnce(expired()).mockResolvedValueOnce(refreshed(1)).mockResolvedValueOnce(expired());

    await expect(apiRequest('/business/profile')).rejects.toBeInstanceOf(HttpError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(readStoredSession()).toBeNull();
  });

  it('spends the single-use refresh token only once when several requests expire together', async () => {
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url === '/auth/token/refresh') return refreshed(1);
      return authOf(init) === 'Bearer access-1' ? jsonResponse(200, { success: true, data: url }) : expired();
    });

    const results = await Promise.all([apiRequest('/a'), apiRequest('/b'), apiRequest('/c')]);

    expect(results).toEqual(['/a', '/b', '/c']);
    expect(calls().filter((call) => call.url === '/auth/token/refresh')).toHaveLength(1);
  });

  it('keeps the session when the refresh cannot reach the server', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    fetchMock.mockResolvedValueOnce(expired()).mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(apiRequest('/business/profile')).rejects.toBeInstanceOf(NetworkError);
    expect(listener).not.toHaveBeenCalled();
    expect(readStoredSession()?.refreshToken).toBe('refresh-0');
    unsubscribe();
  });

  it('signs out sessions that have no refresh token (saved before this change)', async () => {
    writeStoredSession({ token: 'old', user: { displayName: 'Ngozi' } });
    fetchMock.mockResolvedValueOnce(expired());

    await expect(apiRequest('/business/profile')).rejects.toBeInstanceOf(HttpError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readStoredSession()).toBeNull();
  });
});

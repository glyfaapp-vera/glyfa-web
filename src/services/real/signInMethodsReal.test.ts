// shapes from staging Swagger at /api/v1/docs (sign-in methods and Google linking)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { realSignInMethodsApi } from './signInMethodsReal';

const pickGoogleAccount = vi.hoisted(() => vi.fn());
vi.mock('@/lib/googleSignIn', async (actual) => ({ ...(await actual<typeof import('@/lib/googleSignIn')>()), pickGoogleAccount }));

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  pickGoogleAccount.mockReset();
  window.localStorage.clear();
});

function request(index: number) {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  return { url, method: init.method, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
}

const linked = { phoneNumber: '+2348109948221', google: { enabled: true, email: 'amina@example.com' }, passkeys: [] };
const unlinked = { phoneNumber: '+2348109948221', google: { enabled: false }, passkeys: [] };

describe('sign-in methods on the backend', () => {
  it('offers Google only', () => {
    expect(realSignInMethodsApi.kinds).toEqual(['google']);
  });

  it('reads the number and the Google account', async () => {
    fetchMock.mockResolvedValueOnce(ok(linked));

    await expect(realSignInMethodsApi.getMethods()).resolves.toEqual({
      phone: '+2348109948221',
      apple: null,
      google: { account: 'amina@example.com', linkedAt: null, lastUsedAt: null },
    });
    expect(request(0)).toMatchObject({ url: '/auth/security/methods', method: 'GET' });
  });

  it('reads Google as not linked when it is off', async () => {
    fetchMock.mockResolvedValueOnce(ok(unlinked));

    await expect(realSignInMethodsApi.getMethods()).resolves.toMatchObject({ google: null });
  });

  it('asks for a code bound to the change', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'check-1', deliveryMode: 'whatsapp', expiresAt: '2026-12-19T20:00:00.000Z' }));
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'check-2', deliveryMode: 'sms', expiresAt: '2026-12-19T20:00:00.000Z' }));

    await expect(realSignInMethodsApi.startCheck('google', 'link')).resolves.toEqual({ challengeId: 'check-1', channel: 'whatsapp', expiresAt: '2026-12-19T20:00:00.000Z' });
    await realSignInMethodsApi.startCheck('google', 'unlink', 'sms');
    expect(request(0).body).toEqual({ action: 'link-google' });
    expect(request(1).body).toEqual({ action: 'unlink-google', deliveryMode: 'sms' });
  });

  it('links the account picked in the pop-up with the grant, then reads the methods again', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'google-1', nonce: 'nonce-1', expiresAt: '2026-12-19T20:00:00.000Z' }));
    fetchMock.mockResolvedValueOnce(ok({ enabled: true, email: 'amina@example.com' }));
    fetchMock.mockResolvedValueOnce(ok(linked));
    pickGoogleAccount.mockImplementationOnce(async (getNonce: () => Promise<string>) => {
      expect(await getNonce()).toBe('nonce-1');
      return { idToken: 'id-token', name: 'Amina', email: 'amina@example.com' };
    });

    await expect(realSignInMethodsApi.link('google', 'grant-1')).resolves.toMatchObject({ google: { account: 'amina@example.com' } });
    expect(request(0)).toMatchObject({ url: '/auth/security/google/challenge', body: { securityChallengeId: 'grant-1' } });
    expect(request(1)).toMatchObject({ url: '/auth/security/google/link', body: { challengeId: 'google-1', idToken: 'id-token', securityChallengeId: 'grant-1' } });
    expect(request(2)).toMatchObject({ url: '/auth/security/methods' });
  });

  it('changes nothing when the pop-up is closed', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'google-1', nonce: 'nonce-1', expiresAt: '2026-12-19T20:00:00.000Z' }));
    pickGoogleAccount.mockImplementationOnce(async (getNonce: () => Promise<string>) => {
      await getNonce();
      return null;
    });

    await expect(realSignInMethodsApi.link('google', 'grant-1')).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says when that Google account is on another glyfa account', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'google-1', nonce: 'nonce-1', expiresAt: '2026-12-19T20:00:00.000Z' }));
    fetchMock.mockResolvedValueOnce(fail(409, 'This Google account is linked to another user'));
    pickGoogleAccount.mockImplementationOnce(async (getNonce: () => Promise<string>) => {
      await getNonce();
      return { idToken: 'id-token', name: 'Amina', email: 'amina@example.com' };
    });

    await expect(realSignInMethodsApi.link('google', 'grant-1')).rejects.toMatchObject({ code: 'google-taken' });
  });

  it('unlinks with the grant', async () => {
    fetchMock.mockResolvedValueOnce(ok({ enabled: false }));
    fetchMock.mockResolvedValueOnce(ok(unlinked));

    await expect(realSignInMethodsApi.unlink('google', 'grant-2')).resolves.toMatchObject({ google: null });
    expect(request(0)).toMatchObject({ url: '/auth/security/google/unlink', method: 'POST', body: { securityChallengeId: 'grant-2' } });
  });
});

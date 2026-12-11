// shapes from staging Swagger at /api/v1/docs (Google sign-in and linking)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import { realAuthApi } from './authReal';
import { realSecurityApi } from './securityReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
});

function request(index: number) {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  const headers = init.headers as Record<string, string>;
  return { url, method: init.method, auth: headers.Authorization, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
}

const challenge = { challengeId: 'ch-1', nonce: 'nonce-1', expiresAt: '2026-12-11T12:05:00.000Z' };
const user = { id: 'u1', fullName: 'Amina Okafor', customName: 'Amina', phoneNumber: '+2348012345678', userType: 'business' };

describe('signing in with Google', () => {
  it('gets a challenge without being signed in', async () => {
    fetchMock.mockResolvedValueOnce(ok(challenge));

    await expect(realAuthApi.startGoogleSignIn()).resolves.toEqual(challenge);
    expect(request(0)).toMatchObject({ url: '/auth/signin/google/challenge', method: 'POST', auth: undefined, body: null });
  });

  it('sends the ID token with the challenge and this device, and opens a session', async () => {
    fetchMock.mockResolvedValueOnce(ok({ accessToken: 'access', refreshToken: 'refresh', sessionId: 's1', expiresIn: 900, user }));

    await expect(realAuthApi.signInWithGoogle('ch-1', 'id-token')).resolves.toEqual({
      session: { token: 'access', refreshToken: 'refresh', sessionId: 's1', user: { displayName: 'Amina' } },
      summary: { displayName: 'Amina' },
    });
    const verify = request(0);
    expect(verify).toMatchObject({ url: '/auth/signin/google/verify', method: 'POST', auth: undefined });
    expect(verify.body).toMatchObject({ challengeId: 'ch-1', idToken: 'id-token', device: { platform: 'web' } });
    expect(verify.body).toHaveProperty('device.deviceId', expect.any(String));
  });

  it('returns null when the Google account is not linked to anyone', async () => {
    fetchMock.mockResolvedValueOnce(fail(401, 'No account is linked to this Google identity'));

    await expect(realAuthApi.signInWithGoogle('ch-1', 'id-token')).resolves.toBeNull();
  });

  it('reports other failures as errors', async () => {
    fetchMock.mockResolvedValueOnce(fail(400, 'The challenge or device is invalid'));

    await expect(realAuthApi.signInWithGoogle('ch-1', 'id-token')).rejects.toMatchObject({ code: 'server' });
  });
});

describe('linking Google in Security', () => {
  beforeEach(() => writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } }));

  it('reads whether Google is linked', async () => {
    fetchMock.mockResolvedValueOnce(ok({ phoneNumber: '+2348012345678', google: { enabled: true, email: 'amina@example.com' }, passkeys: [] }));

    await expect(realSecurityApi.getGoogleLink()).resolves.toEqual({ linked: true, email: 'amina@example.com' });
    expect(request(0)).toMatchObject({ url: '/auth/security/methods', auth: 'Bearer access' });
  });

  it('gets a link challenge for the phone-code grant', async () => {
    fetchMock.mockResolvedValueOnce(ok(challenge));

    await expect(realSecurityApi.startGoogleLink('grant-1')).resolves.toEqual(challenge);
    expect(request(0)).toMatchObject({ url: '/auth/security/google/challenge', method: 'POST', body: { securityChallengeId: 'grant-1' } });
  });

  it('links with the challenge, ID token and grant', async () => {
    fetchMock.mockResolvedValueOnce(ok({ enabled: true, email: 'amina@example.com' }));

    await expect(realSecurityApi.linkGoogle('grant-1', 'ch-1', 'id-token')).resolves.toEqual({ linked: true, email: 'amina@example.com' });
    expect(request(0)).toMatchObject({
      url: '/auth/security/google/link',
      method: 'POST',
      body: { challengeId: 'ch-1', idToken: 'id-token', securityChallengeId: 'grant-1' },
    });
  });

  it('says so when the Google account is on another glyfa account', async () => {
    fetchMock.mockResolvedValueOnce(fail(409, 'This Google account is linked to another user'));

    const error = await realSecurityApi.linkGoogle('grant-1', 'ch-1', 'id-token').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AuthApiError);
    expect(error).toMatchObject({ code: 'google-taken' });
  });

  it('unlinks with the grant', async () => {
    fetchMock.mockResolvedValueOnce(ok({ enabled: false, email: null }));

    await expect(realSecurityApi.unlinkGoogle('grant-2')).resolves.toBeUndefined();
    expect(request(0)).toMatchObject({ url: '/auth/security/google/unlink', method: 'POST', body: { securityChallengeId: 'grant-2' } });
  });
});

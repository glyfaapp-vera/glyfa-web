// shapes from the backend's passkey guide and staging Swagger at /api/v1/docs

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import { PasskeyNoMatchError } from '../securityTypes';
import { realAuthApi } from './authReal';
import { realSecurityApi } from './securityReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string, data?: unknown) =>
  jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message, ...(data ? { data } : {}) });

const bytes = (...values: number[]) => new Uint8Array(values).buffer;

// a stand-in for the browser's passkey prompt
function fakeCredential(kind: 'create' | 'get') {
  return {
    id: 'cred-1',
    rawId: bytes(1, 2, 3),
    type: 'public-key',
    authenticatorAttachment: 'platform',
    getClientExtensionResults: () => ({}),
    response:
      kind === 'create'
        ? { clientDataJSON: bytes(4), attestationObject: bytes(5), getTransports: () => ['internal'] }
        : { clientDataJSON: bytes(4), authenticatorData: bytes(6), signature: bytes(7), userHandle: bytes(8) },
  };
}

let fetchMock: ReturnType<typeof vi.fn>;
let credentials: { create: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  credentials = { create: vi.fn(), get: vi.fn() };
  Object.defineProperty(navigator, 'credentials', { value: credentials, configurable: true });
  window.localStorage.clear();
});

function request(index: number) {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  const headers = init.headers as Record<string, string>;
  return { url, method: init.method, auth: headers.Authorization, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
}

const user = { id: 'u1', fullName: 'Amina Okafor', customName: 'Amina', phoneNumber: '+2348012345678', userType: 'business' };

describe('signing in with a passkey', () => {
  it('asks for options, shows the prompt and opens a session with a refresh token', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ challengeId: 'ch-1', options: { rpId: 'glyfaapp.com', challenge: 'AQID', userVerification: 'required' } }))
      .mockResolvedValueOnce(ok({ accessToken: 'access', refreshToken: 'refresh', sessionId: 's1', expiresIn: 900, user }));
    credentials.get.mockResolvedValue(fakeCredential('get'));

    await expect(realAuthApi.signInWithPasskey()).resolves.toEqual({
      session: { token: 'access', refreshToken: 'refresh', sessionId: 's1', user: { displayName: 'Amina' } },
      summary: { displayName: 'Amina' },
    });

    expect(request(0)).toMatchObject({ url: '/auth/signin/passkey/options', method: 'POST', auth: undefined });
    const verify = request(1);
    expect(verify).toMatchObject({ url: '/auth/signin/passkey/verify', auth: undefined });
    expect(verify.body).toMatchObject({
      challengeId: 'ch-1',
      device: { platform: 'web' },
      response: {
        id: 'cred-1',
        rawId: 'AQID',
        type: 'public-key',
        authenticatorAttachment: 'platform',
        clientExtensionResults: {},
        response: { clientDataJSON: 'BA', authenticatorData: 'Bg', signature: 'Bw', userHandle: 'CA' },
      },
    });
    expect(verify.body).toHaveProperty('device.deviceId', expect.any(String));
  });

  it('returns null when the prompt is dismissed, without calling verify', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'ch-1', options: { challenge: 'AQID' } }));
    credentials.get.mockRejectedValue(new DOMException('cancelled', 'NotAllowedError'));

    await expect(realAuthApi.signInWithPasskey()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null when the passkey is not on any account', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'ch-1', options: { challenge: 'AQID' } })).mockResolvedValueOnce(fail(401, 'Passkey verification failed'));
    credentials.get.mockResolvedValue(fakeCredential('get'));

    await expect(realAuthApi.signInWithPasskey()).resolves.toBeNull();
  });
});

describe('the phone-code check before a passkey change', () => {
  beforeEach(() => writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } }));

  it('starts on WhatsApp by default, or by text when asked', async () => {
    fetchMock.mockImplementation(async () => ok({ challengeId: 'sc-1', action: 'add-passkey', deliveryMode: 'whatsapp', expiresAt: '2026-12-08T12:10:00.000Z' }));

    await expect(realSecurityApi.startSecurityCheck('add-passkey')).resolves.toEqual({
      challengeId: 'sc-1',
      channel: 'whatsapp',
      expiresAt: '2026-12-08T12:10:00.000Z',
    });
    expect(request(0)).toMatchObject({ url: '/auth/security/challenges', auth: 'Bearer access', body: { action: 'add-passkey' } });

    await realSecurityApi.startSecurityCheck('remove-passkey', 'sms');
    expect(request(1).body).toEqual({ action: 'remove-passkey', deliveryMode: 'sms' });
  });

  it('gives back the grant on the right code', async () => {
    fetchMock.mockResolvedValue(ok({ challengeId: 'sc-1', action: 'add-passkey', verifiedAt: '2026-12-08T12:01:00.000Z' }));

    await expect(realSecurityApi.verifySecurityCheck('sc-1', '0427')).resolves.toEqual({ status: 'verified', value: 'sc-1' });
    expect(request(0)).toMatchObject({ url: '/auth/security/challenges/verify', body: { challengeId: 'sc-1', otp: '0427' } });
  });

  it('reports a wrong code with the tries left, and a lock after five', async () => {
    fetchMock.mockResolvedValueOnce(fail(400, 'Incorrect code', { attemptsLeft: 3 }));
    await expect(realSecurityApi.verifySecurityCheck('sc-1', '0000')).resolves.toEqual({ status: 'wrong', attemptsRemaining: 3 });

    fetchMock.mockResolvedValueOnce(fail(429, 'Locked', { lockedUntil: '2026-12-08T12:30:00.000Z' }));
    await expect(realSecurityApi.verifySecurityCheck('sc-1', '0000')).resolves.toEqual({
      status: 'locked',
      lockedUntil: Date.parse('2026-12-08T12:30:00.000Z'),
    });
  });
});

describe('adding, listing and removing passkeys', () => {
  beforeEach(() => writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } }));

  const saved = { id: 'pk-1', name: 'MacBook Touch ID', deviceType: 'singleDevice', backedUp: false, createdAt: '2026-12-08T12:00:00.000Z' };

  it('registers a passkey with the grant from the code check', async () => {
    fetchMock
      .mockResolvedValueOnce(
        ok({
          challengeId: 'reg-1',
          options: {
            challenge: 'AQID',
            rp: { name: 'Glyfa', id: 'glyfaapp.com' },
            user: { id: 'BAUG', name: '+2348012345678' },
            authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
          },
        }),
      )
      .mockResolvedValueOnce(ok(saved));
    credentials.create.mockResolvedValue(fakeCredential('create'));

    await expect(realSecurityApi.addPasskey('sc-1', 'MacBook Touch ID')).resolves.toMatchObject({ id: 'pk-1', name: 'MacBook Touch ID' });

    expect(request(0)).toMatchObject({ url: '/auth/security/passkeys/registration/options', body: { name: 'MacBook Touch ID' } });
    expect(request(1)).toMatchObject({
      url: '/auth/security/passkeys/registration/verify',
      body: {
        challengeId: 'reg-1',
        securityChallengeId: 'sc-1',
        name: 'MacBook Touch ID',
        response: { id: 'cred-1', rawId: 'AQID', clientExtensionResults: {}, response: { clientDataJSON: 'BA', attestationObject: 'BQ', transports: ['internal'] } },
      },
    });
    // the server's choices reach the browser prompt
    const [[{ publicKey }]] = credentials.create.mock.calls as [[{ publicKey: PublicKeyCredentialCreationOptions }]];
    expect(publicKey.rp).toEqual({ name: 'Glyfa', id: 'glyfaapp.com' });
    expect(publicKey.authenticatorSelection).toMatchObject({ residentKey: 'required', userVerification: 'required' });
  });

  it('throws PasskeyNoMatchError when the prompt is dismissed', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'reg-1', options: { challenge: 'AQID', rp: { name: 'Glyfa' }, user: { id: 'BAUG', name: 'x' } } }));
    credentials.create.mockResolvedValue(null);

    await expect(realSecurityApi.addPasskey('sc-1')).rejects.toBeInstanceOf(PasskeyNoMatchError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('lists the passkeys on the account', async () => {
    fetchMock.mockResolvedValue(ok({ phoneNumber: '+2348012345678', google: { enabled: false }, passkeys: [saved] }));
    await expect(realSecurityApi.listPasskeys()).resolves.toEqual([saved]);
    expect(request(0)).toMatchObject({ url: '/auth/security/methods', method: 'GET' });
  });

  it('removes a passkey with its grant', async () => {
    fetchMock.mockResolvedValue(ok({ removed: true }));
    await realSecurityApi.removePasskey('pk-1', 'sc-2');
    expect(request(0)).toMatchObject({ url: '/auth/security/passkeys', method: 'DELETE', body: { passkeyId: 'pk-1', securityChallengeId: 'sc-2' } });
  });

  it('turns a rejected grant into an AuthApiError', async () => {
    fetchMock.mockImplementation(async () => fail(401, 'A valid session and add-passkey grant are required'));
    // a 401 here also tries a token refresh first; with the refresh refused, the error comes through
    const error = await realSecurityApi.removePasskey('pk-1', 'used-grant').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AuthApiError);
  });
});

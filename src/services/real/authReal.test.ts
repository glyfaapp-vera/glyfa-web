// shapes from staging Swagger at /api/v1/docs

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import { realAuthApi } from './authReal';
import { resetTradesCache } from './trades';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, error: string, message: string, data?: unknown) =>
  jsonResponse(statusCode, { success: false, statusCode, error, message, ...(data ? { data } : {}) });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  resetTradesCache();
});

function call(index = -1) {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  return { url, method: init.method, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
}

async function errorCode(promise: Promise<unknown>) {
  const error = await promise.catch((caught: unknown) => caught);
  return error instanceof AuthApiError ? error.code : 'not an AuthApiError';
}

const user = { id: 'u1', fullName: 'Amina Okafor', customName: 'Amina', email: null, phoneNumber: '+2348012345678', userType: 'business' };

describe('real auth: sending codes', () => {
  it('sign in sends phoneNumber and reads the resend time', async () => {
    fetchMock.mockResolvedValue(ok({ phoneNumber: '+2348012345678', resendAvailableAt: '2026-12-02T10:01:00.000Z' }));
    await expect(realAuthApi.sendSignInOtp('+2348012345678')).resolves.toEqual({
      channel: 'sms',
      resendAvailableAt: Date.parse('2026-12-02T10:01:00.000Z'),
    });
    expect(call()).toMatchObject({ url: '/auth/signin/phone/initiate', method: 'POST', body: { phoneNumber: '+2348012345678' } });
  });

  it('sign in: unknown number → not-found, SMS down → send-failed', async () => {
    fetchMock.mockResolvedValueOnce(fail(404, 'Not Found', 'No account was found for this number'));
    expect(await errorCode(realAuthApi.sendSignInOtp('+2348000000000'))).toBe('not-found');
    fetchMock.mockResolvedValueOnce(fail(503, 'Service Unavailable', 'SMS provider is unavailable'));
    expect(await errorCode(realAuthApi.sendSignInOtp('+2348000000000'))).toBe('send-failed');
  });

  it('asking again too soon → too-many, with when it can be tried again', async () => {
    fetchMock.mockResolvedValueOnce(
      fail(429, 'TOO_MANY_REQUESTS', 'Wait before requesting another sign-in code', { resendAvailableAt: '2026-12-11T16:06:07.501Z' }),
    );
    const error = await realAuthApi.sendSignInOtp('+2348012345678').catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: 'too-many', retryAt: Date.parse('2026-12-11T16:06:07.501Z') });

    fetchMock
      .mockResolvedValueOnce(ok({ exists: false, phoneNumber: '+2348033334444' }))
      .mockResolvedValueOnce(fail(429, 'TOO_MANY_REQUESTS', 'Too many codes this hour'));
    const noTime = await realAuthApi.sendSignUpOtp('+2348033334444').catch((caught: unknown) => caught);
    expect(noTime).toMatchObject({ code: 'too-many', retryAt: undefined });
  });

  it('sign up checks the number first and stops if it already has an account', async () => {
    fetchMock.mockResolvedValueOnce(ok({ exists: true, phoneNumber: '+2348012345678' }));
    expect(await errorCode(realAuthApi.sendSignUpOtp('+2348012345678'))).toBe('already-registered');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sign up sends the code when the number is free', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ exists: false, phoneNumber: '+2348033334444' }))
      .mockResolvedValueOnce(ok({ resendAvailableAt: '2026-12-02T10:01:00.000Z' }));
    const sent = await realAuthApi.sendSignUpOtp('+2348033334444');
    expect(sent.resendAvailableAt).toBe(Date.parse('2026-12-02T10:01:00.000Z'));
    expect(call(0).url).toBe('/auth/signup/phone/check');
    expect(call(1)).toMatchObject({ url: '/auth/signup/phone/initiate', body: { phoneNumber: '+2348033334444' } });
  });
});

describe('real auth: checking codes', () => {
  it('a wrong code counts down, five wrong locks, no attempts left means expired', async () => {
    fetchMock.mockResolvedValueOnce(fail(400, 'Bad Request', 'Incorrect code', { attemptsLeft: 3 }));
    expect(await realAuthApi.verifySignUpCode('+234', '9999')).toEqual({ status: 'wrong', attemptsRemaining: 3 });

    fetchMock.mockResolvedValueOnce(fail(429, 'Too Many Requests', 'Locked', { attemptsLeft: 0, lockedUntil: '2026-12-02T10:25:00.000Z' }));
    expect(await realAuthApi.verifySignUpCode('+234', '9999')).toEqual({
      status: 'locked',
      lockedUntil: Date.parse('2026-12-02T10:25:00.000Z'),
    });

    fetchMock.mockResolvedValueOnce(fail(400, 'Bad Request', 'Code expired'));
    expect(await realAuthApi.verifySignUpCode('+234', '1234')).toEqual({ status: 'expired' });
  });

  it('sign up returns the verification token', async () => {
    fetchMock.mockResolvedValue(ok({ phoneNumber: '+234', verificationToken: 'tok', expiresAt: '2026-12-01T10:20:00.000Z' }));
    expect(await realAuthApi.verifySignUpCode('+234', '0427')).toEqual({ status: 'verified', value: 'tok' });
    expect(call()).toMatchObject({ url: '/auth/signup/phone/verify', body: { phoneNumber: '+234', otp: '0427' } });
  });

  it('sign in signs straight in, with this browser as the device', async () => {
    fetchMock.mockResolvedValue(ok({ accessToken: 'jwt', sessionId: 's9', expiresIn: 2592000, user }));
    const result = await realAuthApi.signInWithCode('+2348012345678', '0427');
    expect(result).toEqual({
      status: 'verified',
      value: { session: { token: 'jwt', sessionId: 's9', user: { displayName: 'Amina' } }, summary: { displayName: 'Amina' } },
    });
    const { body } = call();
    expect(body).toMatchObject({ phoneNumber: '+2348012345678', otp: '0427', device: { platform: 'web' } });
    expect((body!.device as { deviceId: string }).deviceId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('keeps the same device id between sign-ins', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(ok({ accessToken: 'jwt', sessionId: 's9', expiresIn: 1, user })));
    await realAuthApi.signInWithCode('+234', '0427');
    const first = (call().body!.device as { deviceId: string }).deviceId;
    await realAuthApi.signInWithCode('+234', '0427');
    expect((call().body!.device as { deviceId: string }).deviceId).toBe(first);
  });

  it('other failures are still errors', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await errorCode(realAuthApi.signInWithCode('+234', '0427'))).toBe('network');
  });
});

describe('real auth: creating the account', () => {
  const form = {
    phone: '+2348033334444',
    fullName: 'Ngozi Okafor',
    displayName: 'Ngozi',
    businessName: 'Ngozi Hair',
    trade: 'Plumbing',
    location: 'Lagos',
  };
  const trades = [
    { id: 't-plumbing', name: 'Plumbing', slug: 'plumbing', description: '' },
    { id: 't-others', name: 'Others', slug: 'others', description: '' },
  ];
  const registered = () => ok({ accessToken: 'jwt', expiresIn: 1, session: { id: 's1' }, user: { ...user, customName: 'Ngozi' } });

  it('sends the trade id, the state and this device', async () => {
    fetchMock.mockResolvedValueOnce(ok(trades)).mockResolvedValueOnce(registered());
    await expect(realAuthApi.createAccount(form, 'tok')).resolves.toEqual({
      token: 'jwt',
      sessionId: 's1',
      user: { displayName: 'Ngozi' },
    });
    expect(call()).toMatchObject({
      url: '/auth/signup/register',
      body: {
        verificationToken: 'tok',
        fullName: 'Ngozi Okafor',
        customName: 'Ngozi',
        businessName: 'Ngozi Hair',
        trade: 't-plumbing',
        location: { state: 'Lagos', country: 'Nigeria' },
        device: { platform: 'web' },
      },
    });
    expect(call().body).not.toHaveProperty('alternateTrade');
  });

  it('a trade that is not on the list goes as the owner’s words only', async () => {
    fetchMock.mockResolvedValueOnce(ok(trades)).mockResolvedValueOnce(registered());
    await realAuthApi.createAccount({ ...form, trade: 'Hairdresser' }, 'tok');
    expect(call().body).toMatchObject({ alternateTrade: 'Hairdresser' });
    expect(call().body).not.toHaveProperty('trade');
  });
});

describe('real auth: sessions', () => {
  it('lists sessions with a readable device name and place', async () => {
    fetchMock.mockResolvedValue(
      ok({
        sessions: [
          {
            id: 'a',
            device: { platform: 'android', model: 'Tecno Spark 10', osVersion: 'Android 14' },
            location: { city: 'Lagos', region: 'Lagos', country: 'Nigeria' },
            lastActiveAt: '2026-12-02T08:05:00.000Z',
            isCurrent: false,
          },
          {
            id: 'b',
            device: {
              platform: 'web',
              userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
            },
            location: null,
            lastActiveAt: '2026-12-02T08:00:00.000Z',
            isCurrent: true,
          },
        ],
      }),
    );
    await expect(realAuthApi.listSessions()).resolves.toEqual([
      { id: 'a', deviceName: 'Tecno Spark 10', deviceType: 'phone', location: 'Lagos', lastActiveAt: '2026-12-02T08:05:00.000Z', isCurrent: false },
      { id: 'b', deviceName: 'Chrome on Windows', deviceType: 'computer', location: null, lastActiveAt: '2026-12-02T08:00:00.000Z', isCurrent: true },
    ]);
  });

  it('signing out ends this session by its id', async () => {
    writeStoredSession({ token: 'jwt', sessionId: 's 1', user: { displayName: 'Amina' } });
    fetchMock.mockResolvedValue(ok({ sessionId: 's 1', revoked: true }));
    await realAuthApi.signOut();
    expect(call()).toMatchObject({ url: '/auth/sessions/s%201', method: 'DELETE' });
  });

  it('a 401 → unauthorized', async () => {
    fetchMock.mockResolvedValue(fail(401, 'Unauthorized', 'A valid bearer access token is required'));
    expect(await errorCode(realAuthApi.listSessions())).toBe('unauthorized');
  });
});

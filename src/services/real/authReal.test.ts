import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthApiError } from '../authTypes';
import { realAuthApi } from './authReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
});

function lastBody() {
  const [, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

async function errorCode(promise: Promise<unknown>) {
  const error = await promise.catch((caught: unknown) => caught);
  return error instanceof AuthApiError ? error.code : 'not an AuthApiError';
}

describe('real API: backend error codes become screen error codes', () => {
  it.each([
    ['PHONE_ALREADY_REGISTERED', 409, 'already-registered'],
    ['PHONE_NOT_FOUND', 404, 'not-found'],
    ['OTP_DELIVERY_FAILED', 502, 'send-failed'],
    ['SOMETHING_NEW', 500, 'server'],
    ['VALIDATION_FAILED', 400, 'server'],
  ])('%s → %s', async (code, status, expected) => {
    fetchMock.mockResolvedValue(jsonResponse(status, { error: { code, message: 'x' } }));
    expect(await errorCode(realAuthApi.sendSignUpOtp('+2348012345678'))).toBe(expected);
  });

  it('a 401 without a known code → unauthorized', async () => {
    fetchMock.mockResolvedValue(jsonResponse(401, {}));
    expect(await errorCode(realAuthApi.listSessions())).toBe('unauthorized');
  });

  it('no connection → network', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await errorCode(realAuthApi.sendSignInOtp('+2348012345678'))).toBe('network');
  });
});

describe('real API: requests and responses', () => {
  it('turns the resend time from the server into a number', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { channel: 'sms', resendAvailableAt: '2026-11-27T12:01:00Z' }));
    await expect(realAuthApi.sendSignInOtp('+2348012345678')).resolves.toEqual({
      channel: 'sms',
      resendAvailableAt: Date.parse('2026-11-27T12:01:00Z'),
    });
    expect(lastBody()).toEqual({ phone: '+2348012345678' });
  });

  it('turns the lock time into a number and passes other results through', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { status: 'locked', lockedUntil: '2026-11-27T12:15:00Z' }));
    await expect(realAuthApi.verifyOtp('+234', '9999')).resolves.toEqual({
      status: 'locked',
      lockedUntil: Date.parse('2026-11-27T12:15:00Z'),
    });

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { status: 'wrong', attemptsRemaining: 2 }));
    await expect(realAuthApi.verifyOtp('+234', '9999')).resolves.toEqual({ status: 'wrong', attemptsRemaining: 2 });
  });

  it('create account sends the form, the verification token and this device', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { token: 't', user: { displayName: 'Ngozi' } }));
    const form = {
      phone: '+2348033334444',
      fullName: 'Ngozi Okafor',
      displayName: 'Ngozi',
      businessName: 'Ngozi Hair',
      trade: 'Hairdresser',
      location: 'Lagos',
    };
    await realAuthApi.createAccount(form, 'verify_1');

    const body = lastBody();
    expect(body).toMatchObject({ ...form, verificationToken: 'verify_1' });
    expect(body.device).toMatchObject({ type: expect.any(String), name: expect.any(String) });
  });

  it('puts the recovery reference safely in the address', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { status: 'in-review' }));
    await realAuthApi.getRecoveryStatus('REC 48/21');
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe('/recovery/REC%2048%2F21/status');
  });
});

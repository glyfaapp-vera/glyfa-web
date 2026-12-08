// shapes from staging Swagger at /api/v1/docs (business wallet)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import { realPayoutApi, resetPayoutState } from './payoutReal';

vi.mock('../businessApi', () => ({
  businessApi: { getProfile: vi.fn(async () => ({ viewer: { displayName: 'Adaeze', role: 'owner' }, profile: { name: 'Adaeze Hair' } })) },
}));

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string, data?: unknown) =>
  jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message, ...(data ? { data } : {}) });

const banks = { banks: [{ name: 'Access Bank', code: '044', active: true }, { name: 'Guaranty Trust Bank', code: '058', active: true }, { name: 'Old Bank', code: '999', active: false }] };
const methods = { phoneNumber: '+2348031112233', google: { enabled: false }, passkeys: [] };

let fetchMock: ReturnType<typeof vi.fn>;
let routes: Record<string, () => Response>;

beforeEach(() => {
  resetPayoutState();
  routes = {};
  fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    const handler = routes[`${init.method ?? 'GET'} ${url}`];
    if (!handler) throw new Error(`unexpected ${init.method} ${url}`);
    return handler();
  });
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Adaeze' } });
});

const bodyOf = (method: string, url: string) => {
  const call = fetchMock.mock.calls.find(([u, init]) => u === url && (init as RequestInit).method === method);
  return call ? (JSON.parse(String((call[1] as RequestInit).body)) as Record<string, unknown>) : undefined;
};

describe('the payout account', () => {
  it('shows the masked account with the owner phone masked like the rest of the app', async () => {
    routes['GET /business/wallet/payout-account'] = () => ok({ payoutAccount: { bankName: 'Guaranty Trust Bank', accountNumber: '******6789' } });
    routes['GET /auth/security/methods'] = () => ok(methods);

    await expect(realPayoutApi.getPayoutAccount()).resolves.toEqual({
      bankName: 'Guaranty Trust Bank',
      accountLast4: '6789',
      accountName: '',
      verified: true,
      maskedPhone: '0803 *** 2233',
    });
  });

  it('is empty when no account has been saved', async () => {
    routes['GET /business/wallet/payout-account'] = () => ok(null);
    routes['GET /auth/security/methods'] = () => ok(methods);

    await expect(realPayoutApi.getPayoutAccount()).resolves.toMatchObject({ bankName: '', accountLast4: '', verified: false });
  });
});

describe('the code check before a change', () => {
  it('sends on WhatsApp, then verifies with the same challenge', async () => {
    routes['PUT /business/wallet/payout-account/challenge'] = () => ok({ challengeId: 'ch-1', challengeMode: 'code', deliveryMode: 'whatsapp', phoneNumber: '+234***2233' });
    routes['POST /business/wallet/payout-account/challenge/verify'] = () => ok({ challengeId: 'ch-1', verifiedAt: '2026-12-08T10:00:00.000Z', expiresAt: '2026-12-08T11:00:00.000Z' });

    await expect(realPayoutApi.sendStepUpCode()).resolves.toEqual({ channel: 'whatsapp' });
    expect(bodyOf('PUT', '/business/wallet/payout-account/challenge')).toEqual({ challengeMode: 'code', deliveryMode: 'whatsapp' });

    await expect(realPayoutApi.verifyStepUpCode('0427')).resolves.toEqual({ token: 'ch-1', method: 'code', expiresAt: '2026-12-08T11:00:00.000Z' });
    expect(bodyOf('POST', '/business/wallet/payout-account/challenge/verify')).toEqual({ challengeId: 'ch-1', otp: '0427' });
  });

  it('asks for SMS when the person wants a text', async () => {
    routes['PUT /business/wallet/payout-account/challenge'] = () => ok({ challengeId: 'ch-1', deliveryMode: 'sms' });
    await expect(realPayoutApi.sendStepUpCode('sms')).resolves.toEqual({ channel: 'sms' });
    expect(bodyOf('PUT', '/business/wallet/payout-account/challenge')).toMatchObject({ deliveryMode: 'sms' });
  });

  it('reports a wrong code, and fails on a locked or expired one', async () => {
    routes['PUT /business/wallet/payout-account/challenge'] = () => ok({ challengeId: 'ch-1', deliveryMode: 'whatsapp' });
    await realPayoutApi.sendStepUpCode();

    routes['POST /business/wallet/payout-account/challenge/verify'] = () => fail(400, 'Incorrect code', { attemptsLeft: 3 });
    await expect(realPayoutApi.verifyStepUpCode('0000')).resolves.toBe('wrong');

    routes['POST /business/wallet/payout-account/challenge/verify'] = () => fail(429, 'Too many incorrect codes');
    await expect(realPayoutApi.verifyStepUpCode('0000')).rejects.toBeInstanceOf(AuthApiError);
  });
});

describe('changing the account', () => {
  it('finds the bank code, looks up the name and saves with the verified challenge', async () => {
    routes['GET /business/wallet/banks?perPage=100'] = () => ok(banks);
    routes['POST /business/wallet/payout-account/resolve'] = () => ok({ accountNumber: '0123456789', accountName: 'Adaeze Nwosu' });
    routes['PUT /business/wallet/payout-account'] = () =>
      ok({ payoutAccount: { bankCode: '058', bankName: 'Guaranty Trust Bank', accountName: 'Adaeze Nwosu', accountNumber: '0123456789', currency: 'NGN', updatedAt: '2026-12-08T10:00:00.000Z' } });
    routes['GET /auth/security/methods'] = () => ok(methods);

    const change = await realPayoutApi.changePayoutAccount(
      { bankName: 'GTBank', accountNumber: '0123456789' },
      { token: 'ch-1', method: 'code', expiresAt: '2026-12-08T11:00:00.000Z' },
    );

    expect(bodyOf('POST', '/business/wallet/payout-account/resolve')).toEqual({ bankCode: '058', accountNumber: '0123456789' });
    expect(bodyOf('PUT', '/business/wallet/payout-account')).toEqual({
      bankCode: '058',
      accountNumber: '0123456789',
      challengeId: 'ch-1',
      confirmedAccountName: 'Adaeze Nwosu',
    });
    expect(change).toEqual({
      account: { bankName: 'Guaranty Trust Bank', accountLast4: '6789', accountName: 'Adaeze Nwosu', verified: true, maskedPhone: '0803 *** 2233' },
      changedAt: '2026-12-08T10:00:00.000Z',
      actorName: 'Adaeze',
      actorRole: 'owner',
      method: 'code',
    });
  });

  it('fails clearly for a bank the provider does not support', async () => {
    routes['GET /business/wallet/banks?perPage=100'] = () => ok(banks);
    const error = await realPayoutApi
      .changePayoutAccount({ bankName: 'Old Bank', accountNumber: '0123456789' }, { token: 'ch-1', method: 'code', expiresAt: '' })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AuthApiError);
    expect(fetchMock.mock.calls.some(([url]) => url === '/business/wallet/payout-account')).toBe(false);
  });

  it('matches the screen\'s short bank names to Paystack\'s full ones', async () => {
    const paystack = [
      'Access Bank', 'Citibank Nigeria', 'Ecobank Nigeria', 'Fidelity Bank', 'First Bank of Nigeria', 'First City Monument Bank',
      'Globus Bank', 'Guaranty Trust Bank', 'Heritage Bank', 'Keystone Bank', 'Kuda Bank', 'Moniepoint MFB', 'OPay Digital Services Limited (OPay)',
      'PalmPay', 'Polaris Bank', 'Providus Bank', 'Stanbic IBTC Bank', 'Standard Chartered Bank', 'Sterling Bank', 'Union Bank of Nigeria',
      'United Bank For Africa', 'Unity Bank', 'Wema Bank', 'Zenith Bank',
    ].map((name, index) => ({ name, code: String(index), active: true }));
    routes['GET /business/wallet/banks?perPage=100'] = () => ok({ banks: paystack });
    routes['POST /business/wallet/payout-account/resolve'] = () => fail(400, 'stop here');

    const { NIGERIAN_BANKS } = await import('@/data/banks');
    for (const screenName of NIGERIAN_BANKS) {
      fetchMock.mockClear();
      await realPayoutApi.changePayoutAccount({ bankName: screenName, accountNumber: '0123456789' }, { token: 'x', method: 'code', expiresAt: '' }).catch(() => undefined);
      const code = bodyOf('POST', '/business/wallet/payout-account/resolve')?.bankCode;
      const picked = paystack.find((bank) => bank.code === code)?.name;
      expect([screenName, picked]).toEqual([screenName, expect.any(String)]);
      expect(picked!.toLowerCase().replace(/[^a-z]/g, '')).toContain(screenName.toLowerCase().replace(/[^a-z]/g, '').replace('gtbank', 'guaranty').replace('fcmb', 'firstcity').replace('uba', 'unitedbank').replace('firstbank', 'firstbank'));
    }
  });

  it('lists only active banks, with their codes', async () => {
    routes['GET /business/wallet/banks?perPage=100'] = () => ok(banks);
    await expect(realPayoutApi.listBanks()).resolves.toEqual([
      { name: 'Access Bank', code: '044' },
      { name: 'Guaranty Trust Bank', code: '058' },
    ]);
  });
});

describe('not in the backend yet', () => {
  it('fails clearly instead of pretending', async () => {
    for (const attempt of [realPayoutApi.stepUpWithPasskey(), realPayoutApi.submitStepUpRecovery({ 'photo-id': 'a', selfie: 'b', 'business-proof': 'c' })]) {
      await expect(attempt).rejects.toBeInstanceOf(AuthApiError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

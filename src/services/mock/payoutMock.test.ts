import { beforeEach, describe, expect, it } from 'vitest';
import { PasskeyNoMatchError } from '../securityTypes';
import { mockBusinessControls } from './businessMock';
import { mockPayoutApi } from './payoutMock';
import { mockSecurityControls } from './securityMock';

beforeEach(() => {
  window.localStorage.clear();
});

describe('step-up (mock)', () => {
  it('a passed check gives a token that lets the change through once', async () => {
    const token = await mockPayoutApi.stepUpWithPasskey();
    const change = await mockPayoutApi.changePayoutAccount({ bankName: 'Zenith Bank', accountNumber: '0123456789' }, token);
    expect(change.account).toMatchObject({ bankName: 'Zenith Bank', accountLast4: '6789' });
    expect(change.method).toBe('passkey');
    // used once: the same token can't make a second change
    await expect(
      mockPayoutApi.changePayoutAccount({ bankName: 'UBA', accountNumber: '0123456780' }, token),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('refuses a change without a real check', async () => {
    const fake = { token: 'made-up', method: 'code' as const, expiresAt: new Date().toISOString() };
    await expect(
      mockPayoutApi.changePayoutAccount({ bankName: 'UBA', accountNumber: '0123456789' }, fake),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('a failed Face ID check throws PasskeyNoMatchError', async () => {
    mockSecurityControls.setNextUnlockFails(true);
    await expect(mockPayoutApi.stepUpWithPasskey()).rejects.toBeInstanceOf(PasskeyNoMatchError);
  });

  it('the fresh code is 1234', async () => {
    expect(await mockPayoutApi.verifyStepUpCode('1111')).toBe('wrong');
    expect(await mockPayoutApi.verifyStepUpCode('1234')).toMatchObject({ method: 'code' });
  });

  it('an account the bank check cannot find is not-found', async () => {
    const token = await mockPayoutApi.stepUpWithPasskey();
    await expect(
      mockPayoutApi.changePayoutAccount({ bankName: 'UBA', accountNumber: '0123450000' }, token),
    ).rejects.toMatchObject({ code: 'not-found' });
  });

  it('staff cannot open the payout account', async () => {
    mockBusinessControls.setRole('staff');
    await expect(mockPayoutApi.getPayoutAccount()).rejects.toMatchObject({ code: 'forbidden' });
  });
});

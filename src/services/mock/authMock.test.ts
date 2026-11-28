import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthApiError, OTP_LOCK_MINUTES } from '../authTypes';
import { mockAuthApi, mockControls } from './authMock';

// The mock waits a little to feel like a network. Fake timers skip the waiting.
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse('2026-11-27T12:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

async function run<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
  await vi.advanceTimersByTimeAsync(2000);
  const result = await settled;
  if ('error' in result) throw result.error;
  return result.value;
}

async function errorCode(promise: Promise<unknown>) {
  try {
    await run(promise);
  } catch (error) {
    return error instanceof AuthApiError ? error.code : 'not an AuthApiError';
  }
  return 'no error';
}

describe('sending codes (test numbers)', () => {
  it('sign up: …5678 is already registered', async () => {
    expect(await errorCode(mockAuthApi.sendSignUpOtp('+2348012345678'))).toBe('already-registered');
  });

  it('sign up: a new number gets the code on WhatsApp, with a 60s resend wait', async () => {
    const requestedAt = Date.now();
    const sent = await run(mockAuthApi.sendSignUpOtp('+2348033334444'));
    expect(sent.channel).toBe('whatsapp');
    // 60s after the code went out (the mock's fake delay is 0.5s).
    expect(sent.resendAvailableAt - requestedAt).toBe(60_500);
  });

  it('…1111 falls back to SMS', async () => {
    expect((await run(mockAuthApi.sendSignUpOtp('+2348011111111'))).channel).toBe('sms');
    expect((await run(mockAuthApi.sendSignInOtp('+2348011111111'))).channel).toBe('sms');
  });

  it('…0000 fails to send on both flows', async () => {
    expect(await errorCode(mockAuthApi.sendSignUpOtp('+2348010000000'))).toBe('send-failed');
    expect(await errorCode(mockAuthApi.sendSignInOtp('+2348010000000'))).toBe('send-failed');
  });

  it('sign in: …5678 works, other numbers are not found', async () => {
    expect((await run(mockAuthApi.sendSignInOtp('+2348012345678'))).channel).toBe('whatsapp');
    expect(await errorCode(mockAuthApi.sendSignInOtp('+2348033334444'))).toBe('not-found');
  });

  it('resend uses the channel the user picked', async () => {
    expect((await run(mockAuthApi.resendOtpByChannel('+2348033334444', 'sms'))).channel).toBe('sms');
  });
});

describe('verifying codes', () => {
  it('1234 is correct and returns a verification token', async () => {
    expect(await run(mockAuthApi.verifyOtp('+2348020000001', '1234'))).toEqual({
      status: 'verified',
      verificationToken: 'verify_+2348020000001',
    });
  });

  it('0000 is expired', async () => {
    expect(await run(mockAuthApi.verifyOtp('+2348020000002', '0000'))).toEqual({ status: 'expired' });
  });

  it('counts down the tries left, then locks for 15 minutes after 5 wrong codes', async () => {
    const phone = '+2348020000003';
    for (const left of [4, 3, 2, 1]) {
      expect(await run(mockAuthApi.verifyOtp(phone, '9999'))).toEqual({ status: 'wrong', attemptsRemaining: left });
    }
    const locked = await run(mockAuthApi.verifyOtp(phone, '9999'));
    expect(locked.status).toBe('locked');

    // Even the right code is refused while locked.
    expect((await run(mockAuthApi.verifyOtp(phone, '1234'))).status).toBe('locked');

    // After the lock ends, the user can try again.
    vi.advanceTimersByTime(OTP_LOCK_MINUTES * 60 * 1000);
    expect((await run(mockAuthApi.verifyOtp(phone, '1234'))).status).toBe('verified');
  });

  it('keeps tries separate for each number', async () => {
    await run(mockAuthApi.verifyOtp('+2348020000004', '9999'));
    expect(await run(mockAuthApi.verifyOtp('+2348020000005', '9999'))).toEqual({
      status: 'wrong',
      attemptsRemaining: 4,
    });
  });
});

describe('accounts and devices', () => {
  it('creating an account signs in with the display name', async () => {
    const session = await run(
      mockAuthApi.createAccount(
        { phone: '+2348033334444', fullName: 'Ngozi Okafor', displayName: 'Ngozi', businessName: 'Ngozi Hair', trade: 'Hairdresser', location: 'Lagos' },
        'verify_x',
      ),
    );
    expect(session.user.displayName).toBe('Ngozi');
    expect(session.token).toMatch(/^mock_/);
  });

  it('signing out other devices keeps only this one', async () => {
    expect((await run(mockAuthApi.listSessions())).length).toBe(4);
    await run(mockAuthApi.signOutSession('s2'));
    expect((await run(mockAuthApi.listSessions())).map((s) => s.id)).toEqual(['s1', 's3', 's4']);
    await run(mockAuthApi.signOutOtherSessions());
    const left = await run(mockAuthApi.listSessions());
    expect(left).toHaveLength(1);
    expect(left[0]?.isCurrent).toBe(true);
  });

  it('can never sign out the current device from the list', async () => {
    await run(mockAuthApi.signOutSession('s1'));
    expect((await run(mockAuthApi.listSessions())).some((s) => s.isCurrent)).toBe(true);
  });
});

describe('recovery', () => {
  it('a photo with "fail" in its name fails to upload', async () => {
    const bad = new File(['x'], 'fail-id.jpg', { type: 'image/jpeg' });
    const good = new File(['x'], 'id.jpg', { type: 'image/jpeg' });
    expect(await errorCode(mockAuthApi.uploadProofPhoto(bad))).toBe('network');
    expect((await run(mockAuthApi.uploadProofPhoto(good))).fileId).toMatch(/^file_/);
  });

  it('a new case starts in review with reference REC-4821', async () => {
    const created = await run(mockAuthApi.submitRecovery({ oldPhone: '+2348012345678', newPhone: '+2348099998888', photos: {} }));
    expect(created.reference).toBe('REC-4821');
    expect(await run(mockAuthApi.getRecoveryStatus('REC-4821'))).toEqual({ status: 'in-review' });
  });

  it('the test buttons choose what the review returns', async () => {
    mockControls.setNextRecoveryOutcome('needs-more');
    expect((await run(mockAuthApi.getRecoveryStatus('REC-4821'))).status).toBe('needs-more');

    // Sending the requested photo puts the case back in review.
    await run(mockAuthApi.resubmitProofPhoto('REC-4821', 'file_1'));
    expect((await run(mockAuthApi.getRecoveryStatus('REC-4821'))).status).toBe('in-review');

    mockControls.setNextRecoveryOutcome('not-approved');
    expect((await run(mockAuthApi.getRecoveryDecision('REC-4821'))).outcome).toBe('not-approved');

    mockControls.setNextRecoveryOutcome('approved');
    expect((await run(mockAuthApi.getRecoveryStatus('REC-4821'))).status).toBe('approved');
    expect((await run(mockAuthApi.getRecoveryDecision('REC-4821'))).devicesSignedOut?.count).toBe(2);
  });
});

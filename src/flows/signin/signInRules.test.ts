import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, missingRequirement, type SignInDraft } from './signInRules';

const codeSent: SignInDraft = { ...EMPTY_DRAFT, e164: '+2348012345678', otpSession: { channel: 'whatsapp', resendAt: 0 } };

describe('sign in: which step can be shown', () => {
  it('the phone step is always open', () => {
    expect(missingRequirement('phone', EMPTY_DRAFT, false)).toBeNull();
  });

  it('code step needs a sent code', () => {
    expect(missingRequirement('otp', EMPTY_DRAFT, false)).toBe('phone');
    expect(missingRequirement('otp', { ...codeSent, e164: '' }, false)).toBe('phone');
    expect(missingRequirement('otp', codeSent, false)).toBeNull();
  });

  it('welcome back and devices need a session', () => {
    expect(missingRequirement('signed-in', codeSent, false)).toBe('phone');
    expect(missingRequirement('devices', codeSent, false)).toBe('phone');
    expect(missingRequirement('signed-in', EMPTY_DRAFT, true)).toBeNull();
    expect(missingRequirement('devices', EMPTY_DRAFT, true)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, missingRequirement, type SignUpDraft } from './signUpRules';

const codeSent: SignUpDraft = {
  ...EMPTY_DRAFT,
  form: { ...EMPTY_DRAFT.form, phone: '+2348033334444' },
  otpSession: { channel: 'whatsapp', resendAt: 0 },
};
const verified: SignUpDraft = { ...codeSent, verificationToken: 'verify_1' };
const aboutDone: SignUpDraft = { ...verified, form: { ...verified.form, fullName: 'Ngozi Okafor', displayName: 'Ngozi' } };

describe('sign up: which step can be shown', () => {
  it('welcome and phone are always open', () => {
    expect(missingRequirement('welcome', EMPTY_DRAFT, false)).toBeNull();
    expect(missingRequirement('phone', EMPTY_DRAFT, false)).toBeNull();
  });

  it('code step needs a sent code, otherwise back to phone', () => {
    expect(missingRequirement('otp', EMPTY_DRAFT, false)).toBe('phone');
    expect(missingRequirement('otp', codeSent, false)).toBeNull();
  });

  it('code step sends a verified user forward, not back (no "phone" flash after verifying)', () => {
    expect(missingRequirement('otp', verified, false)).toBe('about');
  });

  it('about needs a verified number', () => {
    expect(missingRequirement('about', codeSent, false)).toBe('phone');
    expect(missingRequirement('about', verified, false)).toBeNull();
  });

  it('business needs the about answers first', () => {
    expect(missingRequirement('business', EMPTY_DRAFT, false)).toBe('phone');
    expect(missingRequirement('business', verified, false)).toBe('about');
    expect(missingRequirement('business', aboutDone, false)).toBeNull();
  });

  it('once the account exists, about and business lead to ready', () => {
    expect(missingRequirement('about', EMPTY_DRAFT, true)).toBe('ready');
    expect(missingRequirement('business', EMPTY_DRAFT, true)).toBe('ready');
  });

  it('ready is only for signed-in users', () => {
    expect(missingRequirement('ready', aboutDone, false)).toBe('welcome');
    expect(missingRequirement('ready', EMPTY_DRAFT, true)).toBeNull();
  });
});

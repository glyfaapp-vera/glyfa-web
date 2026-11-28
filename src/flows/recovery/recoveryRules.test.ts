import { describe, expect, it } from 'vitest';
import type { RecoveryStep } from '@/types/auth';
import { EMPTY_DRAFT, missingRequirement, type RecoveryDraft } from './recoveryRules';

const withNumber: RecoveryDraft = { ...EMPTY_DRAFT, newPhone: '+2348099998888' };
const submitted: RecoveryDraft = {
  ...withNumber,
  recoveryCase: { reference: 'REC-4821', submittedAt: '2026-11-27T12:00:00Z' },
};
const finished: RecoveryDraft = { ...submitted, result: { displayName: 'Ngozi', devicesSignedOut: 2 } };

describe('recovery: which step can be shown', () => {
  it('the intro steps are always open', () => {
    for (const step of ['cant-get-code', 'overview', 'new-number'] as const) {
      expect(missingRequirement(step, EMPTY_DRAFT)).toBeNull();
    }
  });

  it('proof needs the new number', () => {
    expect(missingRequirement('proof', EMPTY_DRAFT)).toBe('new-number');
    expect(missingRequirement('proof', withNumber)).toBeNull();
  });

  it('review needs a submitted case', () => {
    expect(missingRequirement('under-review', withNumber)).toBe('overview');
    expect(missingRequirement('under-review', submitted)).toBeNull();
  });

  it('more proof needs a request from the reviewer, otherwise back to review', () => {
    expect(missingRequirement('more-proof', submitted)).toBe('under-review');
    expect(
      missingRequirement('more-proof', {
        ...submitted,
        moreProofRequest: { status: 'needs-more', item: 'id-photo', title: 'Too dark', body: 'Retake it' },
      }),
    ).toBeNull();
  });

  it('confirming the new number needs a sent code', () => {
    expect(missingRequirement('confirm-otp', EMPTY_DRAFT)).toBe('overview');
    expect(missingRequirement('confirm-otp', submitted)).toBe('under-review');
    expect(missingRequirement('confirm-otp', { ...submitted, otpSession: { channel: 'whatsapp', resendAt: 0 } })).toBeNull();
  });

  it('not approved needs a reason', () => {
    expect(missingRequirement('not-approved', submitted)).toBe('overview');
    expect(missingRequirement('not-approved', { ...submitted, notApprovedReason: 'Selfie did not match' })).toBeNull();
  });

  it('back in needs a finished recovery', () => {
    expect(missingRequirement('back-in', submitted)).toBe('overview');
    expect(missingRequirement('back-in', finished)).toBeNull();
  });

  it('after finishing, every earlier step leads to back in, but the decision stays viewable', () => {
    const earlier: RecoveryStep[] = ['cant-get-code', 'overview', 'new-number', 'proof', 'under-review', 'more-proof', 'confirm-otp', 'not-approved'];
    for (const step of earlier) expect(missingRequirement(step, finished)).toBe('back-in');
    expect(missingRequirement('decision-log', finished)).toBeNull();
  });
});

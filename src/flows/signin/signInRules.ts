// Sign-in draft (kept in sessionStorage) and the rule for which steps can be shown.
// Kept apart from the screens so it can be unit tested.

import type { SignInSummary } from '@/services/authApi';
import type { OtpChannel, SignInStep } from '@/types/auth';

export const DRAFT_KEY = 'glyfa.signin';

export interface SignInDraft {
  phoneInput: string;
  e164: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  summary: SignInSummary | null;
}

export const EMPTY_DRAFT: SignInDraft = { phoneInput: '', e164: '', otpSession: null, summary: null };

/** The step to send the user to if `step` is missing data, or null if it can be shown. */
export function missingRequirement(step: SignInStep, draft: SignInDraft, signedIn: boolean): SignInStep | null {
  switch (step) {
    case 'otp':
      return draft.otpSession && draft.e164 ? null : 'phone';
    case 'signed-in':
    case 'devices':
      return signedIn ? null : 'phone';
    default:
      return null;
  }
}

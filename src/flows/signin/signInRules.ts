// Sign-in draft (sessionStorage) and step guard, kept out of the screens for testing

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

/** redirect target if `step` is missing data, else null */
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

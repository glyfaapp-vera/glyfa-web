// Sign-up draft (kept in sessionStorage) and the rule for which steps can be shown.
// Kept apart from the screens so it can be unit tested.

import type { OtpChannel, SignUpFormData, SignUpStep } from '@/types/auth';

export const DRAFT_KEY = 'glyfa.signup';

export interface SignUpDraft {
  form: SignUpFormData;
  /** What the user typed, so the phone field shows it unchanged if they go back. */
  phoneInput: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  /** Proof the phone was confirmed; used once to create the account. */
  verificationToken: string | null;
}

export const EMPTY_DRAFT: SignUpDraft = {
  form: { phone: '', fullName: '', displayName: '', businessName: '', trade: '', location: '' },
  phoneInput: '',
  otpSession: null,
  verificationToken: null,
};

/**
 * A step can't be shown without what earlier steps collected (e.g. after a refresh in a
 * new tab, or a typed-in address). Returns the furthest step the user can use instead,
 * or null if `step` can be shown. Completed steps send the user forward, not back.
 */
export function missingRequirement(step: SignUpStep, draft: SignUpDraft, signedIn: boolean): SignUpStep | null {
  switch (step) {
    case 'otp':
      if (draft.verificationToken) return 'about';
      return draft.otpSession && draft.form.phone ? null : 'phone';
    case 'about':
      if (signedIn) return 'ready';
      return draft.verificationToken ? null : 'phone';
    case 'business':
      if (signedIn) return 'ready';
      if (!draft.verificationToken) return 'phone';
      return draft.form.fullName && draft.form.displayName ? null : 'about';
    case 'ready':
      return signedIn ? null : 'welcome';
    default:
      return null;
  }
}

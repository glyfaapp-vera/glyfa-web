// Sign-up draft (sessionStorage) and step guard, kept out of the screens for testing

import type { OtpChannel, SignUpFormData, SignUpStep } from '@/types/auth';

export const DRAFT_KEY = 'glyfa.signup';

export interface SignUpDraft {
  form: SignUpFormData;
  /** raw input, so the field shows it unchanged on Back */
  phoneInput: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  /** proof the phone was confirmed; single use, for creating the account */
  verificationToken: string | null;
}

export const EMPTY_DRAFT: SignUpDraft = {
  form: { phone: '', fullName: '', displayName: '', businessName: '', trade: '', location: '' },
  phoneInput: '',
  otpSession: null,
  verificationToken: null,
};

/** Furthest usable step if `step` is missing data, else null. Completed steps redirect forward. */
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


import type { OtpChannel, SignUpFormData, SignUpStep } from '@/types/auth';

export const DRAFT_KEY = 'glyfa.signup';

export interface SignUpDraft {
  form: SignUpFormData;
  /** raw input so Back shows it unchanged */
  phoneInput: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  /** single use, needed to create the account */
  verificationToken: string | null;
}

export const EMPTY_DRAFT: SignUpDraft = {
  form: { phone: '', fullName: '', displayName: '', businessName: '', trade: '', location: '' },
  phoneInput: '',
  otpSession: null,
  verificationToken: null,
};

/** redirect target if `step` is missing data, else null. finished steps redirect forward */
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

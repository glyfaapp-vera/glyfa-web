// Recovery draft (sessionStorage) and step guard, kept out of the screens for testing

import type { RecoveryCase, RecoveryResult, RecoveryStatus } from '@/services/authApi';
import type { OtpChannel, RecoveryEntry, RecoveryStep } from '@/types/auth';

export interface RecoveryDraft {
  /** set by prepareRecovery() */
  entry: RecoveryEntry | null;
  newPhoneInput: string;
  newPhone: string;
  recoveryCase: RecoveryCase | null;
  moreProofRequest: Extract<RecoveryStatus, { status: 'needs-more' }> | null;
  notApprovedReason: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  result: RecoveryResult | null;
  /** Where Back goes from screens reachable from more than one place. */
  proofBackTo: RecoveryStep;
  decisionBackTo: RecoveryStep;
}

export const EMPTY_DRAFT: RecoveryDraft = {
  entry: null,
  newPhoneInput: '',
  newPhone: '',
  recoveryCase: null,
  moreProofRequest: null,
  notApprovedReason: '',
  otpSession: null,
  result: null,
  proofBackTo: 'new-number',
  decisionBackTo: 'back-in',
};

/** redirect target if `step` is missing data, else null */
export function missingRequirement(step: RecoveryStep, draft: RecoveryDraft): RecoveryStep | null {
  const hasCase = Boolean(draft.recoveryCase);
  // finished: every earlier step redirects to "You are back in"
  if (draft.result && step !== 'back-in' && step !== 'decision-log') return 'back-in';
  switch (step) {
    case 'proof':
      return draft.newPhone ? null : 'new-number';
    case 'under-review':
      return hasCase ? null : 'overview';
    case 'more-proof':
      return hasCase && draft.moreProofRequest ? null : hasCase ? 'under-review' : 'overview';
    case 'confirm-otp':
      return hasCase && draft.otpSession ? null : hasCase ? 'under-review' : 'overview';
    case 'back-in':
      return draft.result ? null : 'overview';
    case 'decision-log':
      return hasCase ? null : 'overview';
    case 'not-approved':
      return hasCase && draft.notApprovedReason ? null : 'overview';
    default:
      return null;
  }
}

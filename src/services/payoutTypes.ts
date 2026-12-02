// shared by mock and real, both implement PayoutApi so tsc catches drift
//
// M-59 step-up authentication. Changing the payout bank account or phone number, or sharing
// records, needs a fresh check first, even on a device that's already signed in. The server
// gives out a short-lived step-up token when the check passes and refuses the change without it.

export interface PayoutAccount {
  bankName: string;
  /** last 4 digits */
  accountLast4: string;
  accountName: string;
  verified: boolean;
  /** "0803 *** 2233" */
  maskedPhone: string;
}

export type StepUpMethod = 'passkey' | 'code';

export interface StepUpToken {
  token: string;
  method: StepUpMethod;
  /** ISO 8601 */
  expiresAt: string;
}

export interface PayoutChange {
  account: PayoutAccount;
  /** ISO 8601 */
  changedAt: string;
  actorName: string;
  actorRole: 'owner' | 'staff';
  method: StepUpMethod;
}

export type RecoveryProof = 'photo-id' | 'selfie' | 'business-proof';

export interface StepUpRecoveryResult {
  /** ISO 8601 */
  decidedAt: string;
  evidence: string;
  sessionsEnded: number;
}

export interface PayoutApi {
  getPayoutAccount(): Promise<PayoutAccount>;
  /** throws PasskeyNoMatchError when the face or finger doesn't match */
  stepUpWithPasskey(): Promise<StepUpToken>;
  sendStepUpCode(channel?: 'whatsapp' | 'sms'): Promise<{ channel: 'whatsapp' | 'sms' }>;
  /** 'wrong' when the code doesn't match */
  verifyStepUpCode(code: string): Promise<StepUpToken | 'wrong'>;
  /** refused (403) without a valid step-up token. the server checks the account name first */
  changePayoutAccount(input: { bankName: string; accountNumber: string }, stepUp: StepUpToken): Promise<PayoutChange>;
  uploadRecoveryProof(kind: RecoveryProof, file: File, onProgress?: (fraction: number) => void): Promise<{ fileId: string }>;
  /** a person reviews it; affected sessions end when approved */
  submitStepUpRecovery(fileIds: Record<RecoveryProof, string>): Promise<{ reference: string }>;
  getStepUpRecoveryStatus(reference: string): Promise<{ status: 'in-review' } | ({ status: 'approved' } & StepUpRecoveryResult)>;
}

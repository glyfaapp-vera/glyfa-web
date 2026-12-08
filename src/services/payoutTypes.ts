// sensitive changes need a short-lived step-up token, even on a signed-in device

export interface PayoutAccount {
  bankName: string;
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
  /** throws PasskeyNoMatchError on a failed check */
  stepUpWithPasskey(): Promise<StepUpToken>;
  sendStepUpCode(channel?: 'whatsapp' | 'sms'): Promise<{ channel: 'whatsapp' | 'sms' }>;
  verifyStepUpCode(code: string): Promise<StepUpToken | 'wrong'>;
  /** 403 without a valid step-up token */
  changePayoutAccount(input: { bankName: string; accountNumber: string }, stepUp: StepUpToken): Promise<PayoutChange>;
  /** Nigerian banks the payment provider supports, with the codes resolveAccount needs */
  listBanks(): Promise<{ name: string; code: string }[]>;
  /** the account holder's name, to show for confirmation before saving */
  resolveAccount(bankCode: string, accountNumber: string): Promise<{ accountName: string }>;
  uploadRecoveryProof(kind: RecoveryProof, file: File, onProgress?: (fraction: number) => void): Promise<{ fileId: string }>;
  /** reviewed by a person, sessions are ended on approval */
  submitStepUpRecovery(fileIds: Record<RecoveryProof, string>): Promise<{ reference: string }>;
  getStepUpRecoveryStatus(reference: string): Promise<{ status: 'in-review' } | ({ status: 'approved' } & StepUpRecoveryResult)>;
}

// Shapes and rules shared by the mock and real auth APIs.
// Both implementations must satisfy `AuthApi`, so TypeScript flags any drift.

import type { DeviceSession, OtpChannel, SignUpFormData } from '@/types/auth';

// Rules from the M-01 acceptance criteria and the designs.
export const OTP_LENGTH = 4;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MINUTES = 15;
export const OTP_EXPIRY_MINUTES = 10;
/** Not specified anywhere; the design shows "Send again in 0:45". Confirm with the PM. */
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const PROOF_MAX_BYTES = 10 * 1024 * 1024;

export type AuthErrorCode =
  | 'already-registered'
  | 'not-found'
  | 'send-failed'
  | 'unauthorized'
  | 'timeout'
  | 'network';

/** The one error type screens need to understand. HTTP details are mapped to a `code`. */
export class AuthApiError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
  }
}

/** A signed-in user. `token` is whatever the backend uses to identify the session. */
export interface AuthSession {
  token: string;
  user: { displayName: string };
}

export interface SendOtpResult {
  /** The channel the code was actually delivered on (SMS after a WhatsApp failure). */
  channel: OtpChannel;
  /** Earliest time (ms since epoch) the user may ask for another code. */
  resendAvailableAt: number;
}

export type VerifyOtpResult =
  /** `verificationToken` proves the number was confirmed; pass it to the next call. */
  | { status: 'verified'; verificationToken: string }
  | { status: 'wrong'; attemptsRemaining: number }
  | { status: 'locked'; lockedUntil: number }
  | { status: 'expired' };

export interface SignInSummary {
  displayName: string;
  /** The sign-in before this one, or null if this is the first. */
  previousSignIn: { at: string; deviceName: string } | null;
}

export interface RecoverySubmission {
  oldPhone: string;
  newPhone: string;
  /** Uploaded proof photo ids, keyed by proof item. */
  photos: Partial<Record<'id-photo' | 'selfie-id' | 'workplace', string>>;
  /** E.164 number of a customer who can vouch for the owner. */
  customerPhone?: string;
}

export interface RecoveryCase {
  reference: string;
  submittedAt: string;
}

export type RecoveryStatus =
  | { status: 'in-review' }
  | { status: 'needs-more'; item: 'id-photo' | 'selfie-id' | 'workplace'; title: string; body: string }
  | { status: 'approved' }
  | { status: 'not-approved'; reason: string };

export interface RecoveryResult {
  displayName: string;
  devicesSignedOut: number;
}

export interface RecoveryDecision {
  outcome: 'approved' | 'not-approved';
  decidedAt: string;
  proofReviewed: string;
  reviewer: string;
  why: string;
  /** Only for approved cases. */
  devicesSignedOut?: { count: number; at: string };
}

export interface AuthApi {
  // Codes
  sendSignUpOtp(phone: string): Promise<SendOtpResult>;
  sendSignInOtp(phone: string): Promise<SendOtpResult>;
  /** "Try WhatsApp again" / "Text me the code". */
  resendOtpByChannel(phone: string, channel: OtpChannel): Promise<SendOtpResult>;
  verifyOtp(phone: string, code: string): Promise<VerifyOtpResult>;

  // Accounts and sessions
  createAccount(form: SignUpFormData, verificationToken: string): Promise<AuthSession>;
  completeSignIn(verificationToken: string): Promise<{ session: AuthSession; summary: SignInSummary }>;
  signOut(): Promise<void>;
  listSessions(): Promise<DeviceSession[]>;
  signOutSession(sessionId: string): Promise<void>;
  signOutOtherSessions(): Promise<void>;

  // Recovery
  uploadProofPhoto(file: File): Promise<{ fileId: string }>;
  submitRecovery(submission: RecoverySubmission): Promise<RecoveryCase>;
  getRecoveryStatus(reference: string): Promise<RecoveryStatus>;
  resubmitProofPhoto(reference: string, fileId: string): Promise<void>;
  cancelRecovery(reference: string): Promise<void>;
  sendRecoveryConfirmOtp(reference: string, newPhone: string): Promise<SendOtpResult>;
  completeRecovery(
    reference: string,
    verificationToken: string,
  ): Promise<{ session: AuthSession; result: RecoveryResult }>;
  getRecoveryDecision(reference: string): Promise<RecoveryDecision>;
}

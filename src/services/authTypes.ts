// shared by mock and real, both implement AuthApi so tsc catches drift

import type { DeviceSession, OtpChannel, SignUpFormData } from '@/types/auth';

// from the M-01 acceptance criteria and the designs
export const OTP_LENGTH = 4;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MINUTES = 15;
export const OTP_EXPIRY_MINUTES = 10;
// TODO(pm): cooldown isn't specified anywhere (design shows "Send again in 0:45"), 60s is a guess
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const PROOF_MAX_BYTES = 10 * 1024 * 1024;

export type AuthErrorCode =
  | 'already-registered'
  /** phone not registered on sign-in; elsewhere, the thing asked for doesn't exist (404) */
  | 'not-found'
  | 'send-failed'
  | 'unauthorized'
  /** signed in but not allowed, e.g. staff on an owner-only endpoint (403) */
  | 'forbidden'
  | 'timeout'
  /** no response at all (offline, DNS, CORS) */
  | 'network'
  /** any other 4xx/5xx */
  | 'server';

/** the only error screens deal with, HTTP details get mapped to `code` */
export class AuthApiError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
  }
}

/** token: whatever the backend uses to identify the session */
export interface AuthSession {
  token: string;
  user: { displayName: string };
}

export interface SendOtpResult {
  /** channel actually used (SMS if WhatsApp failed) */
  channel: OtpChannel;
  /** ms since epoch */
  resendAvailableAt: number;
}

export type VerifyOtpResult =
  /** pass verificationToken on to the next call */
  | { status: 'verified'; verificationToken: string }
  | { status: 'wrong'; attemptsRemaining: number }
  | { status: 'locked'; lockedUntil: number }
  | { status: 'expired' };

export interface SignInSummary {
  displayName: string;
  /** null on first sign-in */
  previousSignIn: { at: string; deviceName: string } | null;
}

export interface RecoverySubmission {
  oldPhone: string;
  newPhone: string;
  /** uploaded file ids by proof item */
  photos: Partial<Record<'id-photo' | 'selfie-id' | 'workplace', string>>;
  /** E.164, a customer who can vouch for the owner */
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
  /** approved only */
  devicesSignedOut?: { count: number; at: string };
}

export interface AuthApi {
  // codes
  sendSignUpOtp(phone: string): Promise<SendOtpResult>;
  sendSignInOtp(phone: string): Promise<SendOtpResult>;
  /** "Try WhatsApp again" / "Text me the code" */
  resendOtpByChannel(phone: string, channel: OtpChannel): Promise<SendOtpResult>;
  verifyOtp(phone: string, code: string): Promise<VerifyOtpResult>;

  // accounts and sessions
  createAccount(form: SignUpFormData, verificationToken: string): Promise<AuthSession>;
  completeSignIn(verificationToken: string): Promise<{ session: AuthSession; summary: SignInSummary }>;
  signOut(): Promise<void>;
  listSessions(): Promise<DeviceSession[]>;
  signOutSession(sessionId: string): Promise<void>;
  signOutOtherSessions(): Promise<void>;

  // recovery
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

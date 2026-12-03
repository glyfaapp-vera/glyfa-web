// shared by mock and real, both implement AuthApi so tsc catches drift

import type { DeviceSession, OtpChannel, SignUpFormData } from '@/types/auth';

// from the M-01 acceptance criteria and the designs
export const OTP_LENGTH = 4;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MINUTES = 15;
export const OTP_EXPIRY_MINUTES = 10;
// staging sends resendAvailableAt with each code; this is only the fallback if it's missing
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

/** token: the bearer access token */
export interface AuthSession {
  token: string;
  /** this session's id, used to sign it out. missing on mock sessions saved before it existed */
  sessionId?: string;
  user: { displayName: string };
}

export interface SendOtpResult {
  /** channel actually used (SMS if WhatsApp failed) */
  channel: OtpChannel;
  /** ms since epoch */
  resendAvailableAt: number;
}

/**
 * T is what a correct code gives back: a verification token for sign up and recovery,
 * the new session for sign in
 */
export type VerifyOtpResult<T = string> =
  | { status: 'verified'; value: T }
  | { status: 'wrong'; attemptsRemaining: number }
  | { status: 'locked'; lockedUntil: number }
  | { status: 'expired' };

export interface SignInSummary {
  displayName: string;
  /** null on first sign-in, undefined when the backend doesn't say */
  previousSignIn?: { at: string; deviceName: string } | null;
}

export interface SignedIn {
  session: AuthSession;
  summary: SignInSummary;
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
  /** sign up: a correct code gives a token for createAccount */
  verifySignUpCode(phone: string, code: string): Promise<VerifyOtpResult>;
  /** sign in: a correct code signs straight in */
  signInWithCode(phone: string, code: string): Promise<VerifyOtpResult<SignedIn>>;

  // accounts and sessions
  createAccount(form: SignUpFormData, verificationToken: string): Promise<AuthSession>;
  /** ends this session on the server */
  signOut(): Promise<void>;
  listSessions(): Promise<DeviceSession[]>;
  signOutSession(sessionId: string): Promise<void>;
  signOutOtherSessions(): Promise<void>;

  // recovery
  /** "Try WhatsApp again" / "Text me the code" */
  resendOtpByChannel(phone: string, channel: OtpChannel): Promise<SendOtpResult>;
  /** confirms the new number; a correct code gives a token for completeRecovery */
  verifyRecoveryCode(phone: string, code: string): Promise<VerifyOtpResult>;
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

// mock and real both implement AuthApi, tsc catches drift

import type { DeviceSession, OtpChannel, SignUpFormData } from '@/types/auth';

export const OTP_LENGTH = 4;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MINUTES = 15;
export const OTP_EXPIRY_MINUTES = 10;
// fallback when the server doesn't send resendAvailableAt
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const PROOF_MAX_BYTES = 10 * 1024 * 1024;

export type AuthErrorCode =
  | 'already-registered'
  /** 404, or phone not registered on sign-in */
  | 'not-found'
  | 'send-failed'
  | 'unauthorized'
  /** 403, signed in but not allowed */
  | 'forbidden'
  /** 409 on linking Google: that Google account is already on another glyfa account */
  | 'google-taken'
  /** something newer was saved since */
  | 'conflict'
  /** 429: asked again too soon, or too many tries. retryAt says when, if the backend did */
  | 'too-many'
  | 'timeout'
  /** no response: offline, DNS, CORS */
  | 'network'
  /** any other 4xx/5xx */
  | 'server';

/** screens only handle this, HTTP errors are mapped to `code` */
export class AuthApiError extends Error {
  readonly code: AuthErrorCode;
  /** epoch ms when it can be tried again; only set for 'too-many' */
  readonly retryAt: number | undefined;

  constructor(code: AuthErrorCode, message: string, retryAt?: number) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
    this.retryAt = retryAt;
  }
}

export interface AuthSession {
  token: string;
  /** missing on older saved mock sessions */
  sessionId?: string;
  /** single-use; swapped for a new access token when the old one expires. mock sessions have none */
  refreshToken?: string;
  user: { displayName: string };
}

export interface SendOtpResult {
  /** can be SMS if WhatsApp failed */
  channel: OtpChannel;
  /** ms since epoch */
  resendAvailableAt: number;
}

/** T is a verification token, or the session for sign in */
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
  /**
   * staff are signed in on one phone at a time. set when this account is still signed in
   * somewhere else: the screen asks before taking over, which signs that phone out.
   * TODO(backend): not in Swagger yet; the real client never sets it
   */
  otherPhone?: OtherPhone;
}

/** one Google attempt: give Google the nonce, send the challenge ID back with its token. single-use, 5 minutes */
export interface GoogleChallenge {
  challengeId: string;
  nonce: string;
  /** ISO 8601 */
  expiresAt: string;
}

export interface OtherPhone {
  deviceName: string;
  /** ISO 8601 */
  lastActiveAt: string;
  /** who sees the change on their Team page */
  ownerName: string;
}

export interface RecoverySubmission {
  oldPhone: string;
  newPhone: string;
  /** file ids by proof item */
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
  /** returns a token for createAccount */
  verifySignUpCode(phone: string, code: string): Promise<VerifyOtpResult>;
  /** signs straight in on a correct code */
  signInWithCode(phone: string, code: string): Promise<VerifyOtpResult<SignedIn>>;
  /**
   * sign in with a passkey already added on this account: no phone number or code.
   * null when the person dismissed the prompt or no passkey on this device matched
   */
  signInWithPasskey(): Promise<SignedIn | null>;
  /** a nonce for Google's sign-in pop-up (src/lib/googleSignIn.ts). one per attempt */
  startGoogleSignIn(): Promise<GoogleChallenge>;
  /**
   * sign in with Google's ID token. only works for a Google account already linked in
   * Security settings: null when it isn't linked to any glyfa account
   */
  signInWithGoogle(challengeId: string, idToken: string): Promise<SignedIn | null>;

  // accounts and sessions
  createAccount(form: SignUpFormData, verificationToken: string): Promise<AuthSession>;
  signOut(): Promise<void>;
  listSessions(): Promise<DeviceSession[]>;
  signOutSession(sessionId: string): Promise<void>;
  signOutOtherSessions(): Promise<void>;

  // recovery
  resendOtpByChannel(phone: string, channel: OtpChannel): Promise<SendOtpResult>;
  /** confirms the new number, returns a token for completeRecovery */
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

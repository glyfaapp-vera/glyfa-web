// MOCK auth API.
// The screens call these functions. When the backend endpoints are ready,
// replace the bodies with real fetch calls and keep the signatures, so the
// screens don't need to change.

import type { DeviceSession, OtpChannel, SignUpFormData } from '@/types/auth';

// Rules from the M-01 acceptance criteria and the designs.
export const OTP_LENGTH = 4;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MINUTES = 15;
export const OTP_EXPIRY_MINUTES = 10;
/** Not specified anywhere; the design shows "Send again in 0:45". Confirm with the PM. */
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

export type AuthErrorCode = 'already-registered' | 'not-found' | 'send-failed' | 'network';

export class AuthApiError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
  }
}

export interface SendOtpResult {
  /** The channel the code was actually delivered on (SMS after a WhatsApp failure). */
  channel: OtpChannel;
  /** Earliest time (ms) the user may ask for another code. */
  resendAvailableAt: number;
}

export interface SignInSummary {
  displayName: string;
  /** The sign-in before this one, or null if this is the first. */
  previousSignIn: { at: string; deviceName: string } | null;
}

export type VerifyOtpResult =
  | { status: 'verified' }
  | { status: 'wrong'; attemptsRemaining: number }
  | { status: 'locked'; lockedUntil: number }
  | { status: 'expired' };

// ---------------------------------------------------------------------------
// Mock implementation
// ---------------------------------------------------------------------------
//
// Test numbers (last 4 digits):
//   …5678  has an account ("already registered" in sign up; signs in normally)
//   …1111  has an account, and WhatsApp fails so the code goes by SMS
//   …0000  WhatsApp and SMS both fail
//   anything else: sign up sends by WhatsApp; sign in says "number not found"
//
// Test codes:
//   1234   correct
//   0000   expired
//   other  wrong (5 wrong tries locks for 15 minutes)

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const mockAttempts = new Map<string, { wrongTries: number; lockedUntil: number | null }>();

function mockStateFor(phone: string) {
  let state = mockAttempts.get(phone);
  if (!state) {
    state = { wrongTries: 0, lockedUntil: null };
    mockAttempts.set(phone, state);
  }
  return state;
}

export async function sendSignUpOtp(phone: string): Promise<SendOtpResult> {
  await wait(800);

  if (phone.endsWith('5678')) {
    throw new AuthApiError('already-registered', 'This number already has an account');
  }
  if (phone.endsWith('0000')) {
    throw new AuthApiError('send-failed', 'Could not deliver code by WhatsApp or SMS');
  }

  return {
    channel: phone.endsWith('1111') ? 'sms' : 'whatsapp',
    resendAvailableAt: Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
  };
}

export async function sendSignInOtp(phone: string): Promise<SendOtpResult> {
  await wait(800);

  if (phone.endsWith('0000')) {
    throw new AuthApiError('send-failed', 'Could not deliver code by WhatsApp or SMS');
  }
  if (!phone.endsWith('5678') && !phone.endsWith('1111')) {
    throw new AuthApiError('not-found', 'No account with this number');
  }

  return {
    channel: phone.endsWith('1111') ? 'sms' : 'whatsapp',
    resendAvailableAt: Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
  };
}

export async function verifyOtp(phone: string, code: string): Promise<VerifyOtpResult> {
  await wait(700);

  const state = mockStateFor(phone);

  if (state.lockedUntil !== null) {
    if (Date.now() < state.lockedUntil) return { status: 'locked', lockedUntil: state.lockedUntil };
    state.lockedUntil = null;
    state.wrongTries = 0;
  }

  if (code === '0000') return { status: 'expired' };

  if (code === '1234') {
    mockAttempts.delete(phone);
    return { status: 'verified' };
  }

  state.wrongTries += 1;
  if (state.wrongTries >= OTP_MAX_ATTEMPTS) {
    state.lockedUntil = Date.now() + OTP_LOCK_MINUTES * 60 * 1000;
    return { status: 'locked', lockedUntil: state.lockedUntil };
  }
  return { status: 'wrong', attemptsRemaining: OTP_MAX_ATTEMPTS - state.wrongTries };
}

export async function createAccount(form: SignUpFormData): Promise<{ displayName: string }> {
  await wait(900);
  return { displayName: form.displayName };
}

export async function getSignInSummary(): Promise<SignInSummary> {
  await wait(300);
  return {
    displayName: 'Ngozi',
    previousSignIn: { at: hoursAgo(24 * 8 + 7), deviceName: 'Tecno Spark 10' },
  };
}

// ---------------------------------------------------------------------------
// Sessions ("Where you are signed in")
// ---------------------------------------------------------------------------

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

let mockSessions: DeviceSession[] = [
  { id: 's1', deviceName: 'Tecno Spark 10', location: 'Lagos', lastActiveAt: hoursAgo(0), isCurrent: true },
  { id: 's2', deviceName: 'Samsung Galaxy A14', location: 'Ibadan', lastActiveAt: hoursAgo(48), isCurrent: false },
  { id: 's3', deviceName: 'Chrome on Windows', location: 'Lagos', lastActiveAt: hoursAgo(24 * 6), isCurrent: false },
];

export async function listSessions(): Promise<DeviceSession[]> {
  await wait(500);
  return mockSessions.map((session) => ({ ...session }));
}

export async function signOutSession(sessionId: string): Promise<void> {
  await wait(600);
  mockSessions = mockSessions.filter((session) => session.id !== sessionId || session.isCurrent);
}

export async function signOutOtherSessions(): Promise<void> {
  await wait(800);
  mockSessions = mockSessions.filter((session) => session.isCurrent);
}

// ---------------------------------------------------------------------------
// Recovery (lost number)
// ---------------------------------------------------------------------------

/** "Try WhatsApp again" / "Text me the code" on the "Can't get the code?" screen. */
export async function resendOtpByChannel(phone: string, channel: OtpChannel): Promise<SendOtpResult> {
  await wait(700);
  if (phone.endsWith('0000')) {
    throw new AuthApiError('send-failed', 'Could not deliver code');
  }
  return { channel, resendAvailableAt: Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000 };
}

export const PROOF_MAX_BYTES = 10 * 1024 * 1024;

/** Uploads one proof photo and returns the server's id for it. */
export async function uploadProofPhoto(file: File): Promise<{ fileId: string }> {
  await wait(900);
  // Mock: a file whose name contains "fail" simulates a failed upload.
  if (file.name.toLowerCase().includes('fail')) {
    throw new AuthApiError('network', 'Upload failed');
  }
  return { fileId: `file_${Math.random().toString(36).slice(2, 10)}` };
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

export async function submitRecovery(submission: RecoverySubmission): Promise<RecoveryCase> {
  await wait(1000);
  void submission;
  return { reference: 'REC-4821', submittedAt: new Date().toISOString() };
}

/**
 * Where a recovery case stands. In the real app this comes from the backend
 * (the user may close the app and come back hours later). The mock lets you
 * pick the outcome with the dev-only buttons on the "We are checking it" screen.
 */
export type RecoveryStatus =
  | { status: 'in-review' }
  | { status: 'needs-more'; item: 'id-photo' | 'selfie-id' | 'workplace'; title: string; body: string }
  | { status: 'approved' }
  | { status: 'not-approved'; reason: string };

export async function getRecoveryStatus(
  reference: string,
  mockOutcome: RecoveryStatus['status'] = 'in-review',
): Promise<RecoveryStatus> {
  await wait(500);
  void reference;
  switch (mockOutcome) {
    case 'needs-more':
      return {
        status: 'needs-more',
        item: 'id-photo',
        title: 'Your ID photo is too dark',
        body: 'We could not read the details. Take it again in good light, with all four corners showing.',
      };
    case 'approved':
      return { status: 'approved' };
    case 'not-approved':
      return {
        status: 'not-approved',
        reason: 'The selfie did not match the ID, and we could not reach a customer to confirm.',
      };
    default:
      return { status: 'in-review' };
  }
}

export async function resubmitProofPhoto(reference: string, fileId: string): Promise<void> {
  await wait(800);
  void reference;
  void fileId;
}

/** Sends the confirmation code to the new number once recovery is approved. */
export async function sendRecoveryConfirmOtp(newPhone: string): Promise<SendOtpResult> {
  await wait(700);
  void newPhone;
  return { channel: 'whatsapp', resendAvailableAt: Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000 };
}

export interface RecoveryResult {
  displayName: string;
  devicesSignedOut: number;
}

/** Called after the new number's code is verified: swaps the number and signs out other devices. */
export async function completeRecovery(reference: string): Promise<RecoveryResult> {
  await wait(800);
  void reference;
  return { displayName: 'Ngozi', devicesSignedOut: 2 };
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

export async function getRecoveryDecision(reference: string): Promise<RecoveryDecision> {
  await wait(500);
  void reference;
  const decidedAt = new Date(Date.now() - 60 * 1000).toISOString();
  return mockDecisionOutcome === 'approved'
    ? {
        outcome: 'approved',
        decidedAt,
        proofReviewed: 'ID photo, selfie, workplace photo',
        reviewer: 'glyfa team member, ID ending 07',
        why: 'Selfie matched the ID. Workplace matched your booking link.',
        devicesSignedOut: { count: 2, at: new Date().toISOString() },
      }
    : {
        outcome: 'not-approved',
        decidedAt,
        proofReviewed: 'ID photo, selfie',
        reviewer: 'glyfa team member, ID ending 07',
        why: 'The selfie did not match the ID, and we could not reach a customer to confirm.',
      };
}

let mockDecisionOutcome: RecoveryDecision['outcome'] = 'approved';
/** Mock only: remembers which outcome the dev buttons picked, for the decision record. */
export function setMockDecisionOutcome(outcome: RecoveryDecision['outcome']) {
  mockDecisionOutcome = outcome;
}

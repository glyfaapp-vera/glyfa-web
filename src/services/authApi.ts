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

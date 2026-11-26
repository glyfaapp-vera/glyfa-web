// MOCK auth API.


import type { OtpChannel, SignUpFormData } from '@/types/auth';

// Rules from the M-01 acceptance criteria
export const OTP_LENGTH = 4;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MINUTES = 15;
export const OTP_EXPIRY_MINUTES = 10;

export const OTP_RESEND_COOLDOWN_SECONDS = 60;

export type AuthErrorCode = 'already-registered' | 'send-failed' | 'network';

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
  /** Earliest time 'ms' the user might ask for another code. */
  resendAvailableAt: number;
}

export type VerifyOtpResult =
  | { status: 'verified' }
  | { status: 'wrong'; attemptsRemaining: number }
  | { status: 'locked'; lockedUntil: number }
  | { status: 'expired' };

// 
// Mock implementation
// 
//
// Test numbers (last 4 digits):
//   …5678  already has an account
//   …0000  WhatsApp and SMS both fail
//   …1111  WhatsApp fails, code sent by SMS
//   anything else: sent by WhatsApp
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

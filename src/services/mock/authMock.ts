// fake backend with delays. off with VITE_USE_MOCK_API=false
//
// test numbers (last 4 digits):
//   …5678  has an account ("already registered" on sign up, signs in fine)
//   …1111  has an account, WhatsApp fails so the code goes by SMS
//   …0000  WhatsApp and SMS both fail
//   other  sign up sends by WhatsApp, sign in says "number not found"
//
// codes: 1234 ok, 0000 expired, anything else wrong (5 wrong = 15 min lock)
// proof photos: "fail" in the filename fails the upload
// recovery outcome: "Dev only" buttons (mockControls)

import { detectDevice } from '@/lib/device';
import type { DeviceSession } from '@/types/auth';
import {
  AuthApiError,
  OTP_LOCK_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  type AuthApi,
  type AuthSession,
  type RecoveryDecision,
  type RecoveryStatus,
  type SendOtpResult,
  type VerifyOtpResult,
} from '../authTypes';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const sent = (channel: SendOtpResult['channel']): SendOtpResult => ({
  channel,
  resendAvailableAt: Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
});

const fakeSession = (displayName: string): AuthSession => ({
  token: `mock_${Math.random().toString(36).slice(2, 12)}`,
  sessionId: 's1',
  user: { displayName },
});

const attempts = new Map<string, { wrongTries: number; lockedUntil: number | null }>();

// current session = whatever device you're testing on
const thisDevice = detectDevice();

let sessions: DeviceSession[] = [
  {
    id: 's1',
    deviceName: thisDevice.name,
    deviceType: thisDevice.type,
    location: 'Lagos',
    lastActiveAt: hoursAgo(0),
    isCurrent: true,
  },
  { id: 's2', deviceName: 'Samsung Galaxy A14', deviceType: 'phone', location: 'Ibadan', lastActiveAt: hoursAgo(48), isCurrent: false },
  { id: 's3', deviceName: 'iPad', deviceType: 'tablet', location: 'Abuja', lastActiveAt: hoursAgo(24 * 4), isCurrent: false },
  { id: 's4', deviceName: 'Chrome on Windows', deviceType: 'computer', location: 'Lagos', lastActiveAt: hoursAgo(24 * 6), isCurrent: false },
];

/** 'ok' for a correct code, otherwise the screen state to show */
function checkCode(phone: string, code: string): 'ok' | Exclude<VerifyOtpResult, { status: 'verified' }> {
  let state = attempts.get(phone);
  if (!state) {
    state = { wrongTries: 0, lockedUntil: null };
    attempts.set(phone, state);
  }

  if (state.lockedUntil !== null) {
    if (Date.now() < state.lockedUntil) return { status: 'locked', lockedUntil: state.lockedUntil };
    state.lockedUntil = null;
    state.wrongTries = 0;
  }

  if (code === '0000') return { status: 'expired' };
  if (code === '1234') {
    attempts.delete(phone);
    return 'ok';
  }

  state.wrongTries += 1;
  if (state.wrongTries >= OTP_MAX_ATTEMPTS) {
    state.lockedUntil = Date.now() + OTP_LOCK_MINUTES * 60 * 1000;
    return { status: 'locked', lockedUntil: state.lockedUntil };
  }
  return { status: 'wrong', attemptsRemaining: OTP_MAX_ATTEMPTS - state.wrongTries };
}

let nextRecoveryOutcome: RecoveryStatus['status'] = 'in-review';

// backs the "Dev only" buttons
export const mockControls = {
  setNextRecoveryOutcome(outcome: RecoveryStatus['status']) {
    nextRecoveryOutcome = outcome;
  },
};

export const mockAuthApi: AuthApi = {
  async sendSignUpOtp(phone) {
    await wait(500);
    if (phone.endsWith('5678')) throw new AuthApiError('already-registered', 'This number already has an account');
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not deliver code by WhatsApp or SMS');
    return sent(phone.endsWith('1111') ? 'sms' : 'whatsapp');
  },

  async sendSignInOtp(phone) {
    await wait(500);
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not deliver code by WhatsApp or SMS');
    if (!phone.endsWith('5678') && !phone.endsWith('1111')) {
      throw new AuthApiError('not-found', 'No account with this number');
    }
    return sent(phone.endsWith('1111') ? 'sms' : 'whatsapp');
  },

  async resendOtpByChannel(phone, channel) {
    await wait(400);
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not deliver code');
    return sent(channel);
  },

  async verifySignUpCode(phone, code) {
    await wait(400);
    const result = checkCode(phone, code);
    return result === 'ok' ? { status: 'verified', value: `verify_${phone}` } : result;
  },

  async signInWithCode(phone, code) {
    await wait(500);
    const result = checkCode(phone, code);
    if (result !== 'ok') return result;
    return {
      status: 'verified',
      value: {
        session: fakeSession('Ngozi'),
        summary: {
          displayName: 'Ngozi',
          previousSignIn: { at: hoursAgo(24 * 8 + 7), deviceName: 'Tecno Spark 10' },
        },
      },
    };
  },

  async verifyRecoveryCode(phone, code) {
    await wait(400);
    const result = checkCode(phone, code);
    return result === 'ok' ? { status: 'verified', value: `verify_${phone}` } : result;
  },

  async createAccount(form) {
    await wait(600);
    return fakeSession(form.displayName);
  },

  async signOut() {
    await wait(200);
  },

  async listSessions() {
    await wait(400);
    return sessions.map((session) => ({ ...session }));
  },

  async signOutSession(sessionId) {
    await wait(400);
    sessions = sessions.filter((session) => session.id !== sessionId || session.isCurrent);
  },

  async signOutOtherSessions() {
    await wait(500);
    sessions = sessions.filter((session) => session.isCurrent);
  },

  async uploadProofPhoto(file) {
    await wait(600);
    if (file.name.toLowerCase().includes('fail')) throw new AuthApiError('network', 'Upload failed');
    return { fileId: `file_${Math.random().toString(36).slice(2, 10)}` };
  },

  async submitRecovery() {
    await wait(600);
    nextRecoveryOutcome = 'in-review';
    return { reference: 'REC-4821', submittedAt: new Date().toISOString() };
  },

  async getRecoveryStatus() {
    await wait(300);
    switch (nextRecoveryOutcome) {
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
  },

  async resubmitProofPhoto() {
    await wait(500);
    nextRecoveryOutcome = 'in-review';
  },

  async cancelRecovery() {
    await wait(300);
  },

  async sendRecoveryConfirmOtp() {
    await wait(400);
    return sent('whatsapp');
  },

  async completeRecovery() {
    await wait(500);
    return { session: fakeSession('Ngozi'), result: { displayName: 'Ngozi', devicesSignedOut: 2 } };
  },

  async getRecoveryDecision() {
    await wait(300);
    const decidedAt = new Date(Date.now() - 60 * 1000).toISOString();
    const decision: RecoveryDecision =
      nextRecoveryOutcome === 'not-approved'
        ? {
            outcome: 'not-approved',
            decidedAt,
            proofReviewed: 'ID photo, selfie',
            reviewer: 'glyfa team member, ID ending 07',
            why: 'The selfie did not match the ID, and we could not reach a customer to confirm.',
          }
        : {
            outcome: 'approved',
            decidedAt,
            proofReviewed: 'ID photo, selfie, workplace photo',
            reviewer: 'glyfa team member, ID ending 07',
            why: 'Selfie matched the ID. Workplace matched your booking link.',
            devicesSignedOut: { count: 2, at: new Date().toISOString() },
          };
    return decision;
  },
};

// numbers by last 4: 5678 registered, 1111 registered + WhatsApp fails, 0000 sends fail,
// anything else is unregistered. Chioma's number (0803 111 2233) signs in as staff and is
// still signed in on another phone, to show the one-phone-at-a-time step
// codes: 1234 ok, 0000 expired, else wrong (5 wrong locks for 15 min)
// "fail" in a proof photo filename fails the upload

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
import { mockBusinessControls } from './businessMock';

/** a Google token that isn't linked to any account */
export const MOCK_UNLINKED_GOOGLE_TOKEN = 'mock-unlinked-google';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

export const mockSent = (channel: SendOtpResult['channel']): SendOtpResult => ({
  channel,
  resendAvailableAt: Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
});

export const mockFakeSession = (displayName: string): AuthSession => ({
  token: `mock_${Math.random().toString(36).slice(2, 12)}`,
  sessionId: 's1',
  user: { displayName },
});

/** staff who can sign in on the mock, by number */
export const MOCK_STAFF_SIGN_INS: Record<string, string> = { '+2348031112233': 'Chioma' };

/** today at a clock time, for "Used today at 09:12" */
const todayAt = (hour: number, minute: number) => {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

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
export function mockCheckCode(phone: string, code: string): 'ok' | Exclude<VerifyOtpResult, { status: 'verified' }> {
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

// backs the dev-only buttons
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
    return mockSent(phone.endsWith('1111') ? 'sms' : 'whatsapp');
  },

  async sendSignInOtp(phone) {
    await wait(500);
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not deliver code by WhatsApp or SMS');
    if (!phone.endsWith('5678') && !phone.endsWith('1111') && !MOCK_STAFF_SIGN_INS[phone]) {
      throw new AuthApiError('not-found', 'No account with this number');
    }
    return mockSent(phone.endsWith('1111') ? 'sms' : 'whatsapp');
  },

  async resendOtpByChannel(phone, channel) {
    await wait(400);
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not deliver code');
    return mockSent(channel);
  },

  async verifySignUpCode(phone, code) {
    await wait(400);
    const result = mockCheckCode(phone, code);
    return result === 'ok' ? { status: 'verified', value: `verify_${phone}` } : result;
  },

  async signInWithCode(phone, code) {
    await wait(500);
    const result = mockCheckCode(phone, code);
    if (result !== 'ok') return result;
    const staffName = MOCK_STAFF_SIGN_INS[phone];
    mockBusinessControls.setRole(staffName ? 'staff' : 'owner');
    if (staffName) {
      return {
        status: 'verified',
        value: {
          session: mockFakeSession(staffName),
          summary: { displayName: staffName, previousSignIn: { at: todayAt(9, 12), deviceName: 'Samsung Galaxy A14' } },
          otherPhone: { deviceName: 'Samsung Galaxy A14', lastActiveAt: todayAt(9, 12), ownerName: 'Ngozi' },
        },
      };
    }
    return {
      status: 'verified',
      value: {
        session: mockFakeSession('Ngozi'),
        summary: {
          displayName: 'Ngozi',
          previousSignIn: { at: hoursAgo(24 * 8 + 7), deviceName: 'Tecno Spark 10' },
        },
      },
    };
  },

  async signInWithPasskey() {
    await wait(500);
    return { session: mockFakeSession('Ngozi'), summary: { displayName: 'Ngozi' } };
  },

  async startGoogleSignIn() {
    await wait(300);
    return { challengeId: `google_${Date.now()}`, nonce: 'mock-nonce', expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString() };
  },

  // any Google token signs in as Ngozi, except MOCK_UNLINKED_GOOGLE_TOKEN
  async signInWithGoogle(_challengeId, idToken) {
    await wait(500);
    if (idToken === MOCK_UNLINKED_GOOGLE_TOKEN) return null;
    return { session: mockFakeSession('Ngozi'), summary: { displayName: 'Ngozi' } };
  },

  async verifyRecoveryCode(phone, code) {
    await wait(400);
    const result = mockCheckCode(phone, code);
    return result === 'ok' ? { status: 'verified', value: `verify_${phone}` } : result;
  },

  async createAccount(form) {
    await wait(600);
    return mockFakeSession(form.displayName);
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
    return mockSent('whatsapp');
  },

  async completeRecovery() {
    await wait(500);
    return { session: mockFakeSession('Ngozi'), result: { displayName: 'Ngozi', devicesSignedOut: 2 } };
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

// REAL auth API: calls the glyfa backend through apiRequest.
//
// Sign-up, sign-in and recovery send `device` ({ type, os, browser, name }) so the
// backend can label sessions in "Where you are signed in". The backend should also
// read the User-Agent header itself rather than trusting this blindly.
//
// The paths and response shapes below are a PROPOSAL for the backend questionnaire.
// When the backend dev confirms or changes them, only this file needs updating:
// the screens use the AuthApi interface and never see these details.

import { detectDevice } from '@/lib/device';
import type { DeviceSession, OtpChannel } from '@/types/auth';
import {
  AuthApiError,
  type AuthApi,
  type AuthErrorCode,
  type AuthSession,
  type RecoveryCase,
  type RecoveryDecision,
  type RecoveryResult,
  type RecoveryStatus,
  type SendOtpResult,
  type SignInSummary,
  type VerifyOtpResult,
} from '../authTypes';
import { apiRequest, HttpError, NetworkError } from '../http';

// --- Wire formats (dates as ISO strings, as JSON sends them) ----------------

interface SendOtpResponse {
  channel: OtpChannel;
  resendAvailableAt: string;
}

type VerifyOtpResponse =
  | { status: 'verified'; verificationToken: string }
  | { status: 'wrong'; attemptsRemaining: number }
  | { status: 'locked'; lockedUntil: string }
  | { status: 'expired' };

const toSent = (response: SendOtpResponse): SendOtpResult => ({
  channel: response.channel,
  resendAvailableAt: Date.parse(response.resendAvailableAt),
});

/** Backend error codes → the codes screens understand. To confirm with the backend. */
const ERROR_CODES: Record<string, AuthErrorCode> = {
  PHONE_ALREADY_REGISTERED: 'already-registered',
  PHONE_NOT_FOUND: 'not-found',
  OTP_DELIVERY_FAILED: 'send-failed',
};

/** Runs a request and converts any failure into an AuthApiError. */
async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof AuthApiError) throw error;
    if (error instanceof NetworkError) {
      throw new AuthApiError(error.timedOut ? 'timeout' : 'network', error.message);
    }
    if (error instanceof HttpError) {
      const mapped = (error.code && ERROR_CODES[error.code]) || (error.status === 401 ? 'unauthorized' : 'network');
      throw new AuthApiError(mapped, error.message);
    }
    throw new AuthApiError('network', 'Something went wrong');
  }
}

export const realAuthApi: AuthApi = {
  sendSignUpOtp: (phone) =>
    call(async () =>
      toSent(await apiRequest<SendOtpResponse>('/auth/signup/otp', { method: 'POST', body: { phone }, anonymous: true })),
    ),

  sendSignInOtp: (phone) =>
    call(async () =>
      toSent(await apiRequest<SendOtpResponse>('/auth/signin/otp', { method: 'POST', body: { phone }, anonymous: true })),
    ),

  resendOtpByChannel: (phone, channel) =>
    call(async () =>
      toSent(
        await apiRequest<SendOtpResponse>('/auth/otp/resend', {
          method: 'POST',
          body: { phone, channel },
          anonymous: true,
        }),
      ),
    ),

  verifyOtp: (phone, code) =>
    call(async (): Promise<VerifyOtpResult> => {
      const response = await apiRequest<VerifyOtpResponse>('/auth/otp/verify', {
        method: 'POST',
        body: { phone, code },
        anonymous: true,
      });
      return response.status === 'locked'
        ? { status: 'locked', lockedUntil: Date.parse(response.lockedUntil) }
        : response;
    }),

  createAccount: (form, verificationToken) =>
    call(() =>
      apiRequest<AuthSession>('/auth/signup', {
        method: 'POST',
        body: { ...form, verificationToken, device: detectDevice() },
        anonymous: true,
      }),
    ),

  completeSignIn: (verificationToken) =>
    call(() =>
      apiRequest<{ session: AuthSession; summary: SignInSummary }>('/auth/signin', {
        method: 'POST',
        body: { verificationToken, device: detectDevice() },
        anonymous: true,
      }),
    ),

  signOut: () => call(() => apiRequest<void>('/auth/signout', { method: 'POST' })),

  listSessions: () => call(() => apiRequest<DeviceSession[]>('/auth/sessions')),

  signOutSession: (sessionId) =>
    call(() => apiRequest<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' })),

  signOutOtherSessions: () => call(() => apiRequest<void>('/auth/sessions/others', { method: 'DELETE' })),

  uploadProofPhoto: (file) =>
    call(() => {
      const form = new FormData();
      form.append('file', file);
      // Uploads can be slow on mobile data, so allow longer than the default.
      return apiRequest<{ fileId: string }>('/recovery/uploads', {
        method: 'POST',
        body: form,
        anonymous: true,
        timeoutMs: 60_000,
      });
    }),

  submitRecovery: (submission) =>
    call(() => apiRequest<RecoveryCase>('/recovery', { method: 'POST', body: submission, anonymous: true })),

  getRecoveryStatus: (reference) =>
    call(() => apiRequest<RecoveryStatus>(`/recovery/${encodeURIComponent(reference)}/status`, { anonymous: true })),

  resubmitProofPhoto: (reference, fileId) =>
    call(() =>
      apiRequest<void>(`/recovery/${encodeURIComponent(reference)}/proof`, {
        method: 'POST',
        body: { fileId },
        anonymous: true,
      }),
    ),

  cancelRecovery: (reference) =>
    call(() =>
      apiRequest<void>(`/recovery/${encodeURIComponent(reference)}`, { method: 'DELETE', anonymous: true }),
    ),

  sendRecoveryConfirmOtp: (reference, newPhone) =>
    call(async () =>
      toSent(
        await apiRequest<SendOtpResponse>(`/recovery/${encodeURIComponent(reference)}/otp`, {
          method: 'POST',
          body: { phone: newPhone },
          anonymous: true,
        }),
      ),
    ),

  completeRecovery: (reference, verificationToken) =>
    call(() =>
      apiRequest<{ session: AuthSession; result: RecoveryResult }>(
        `/recovery/${encodeURIComponent(reference)}/complete`,
        { method: 'POST', body: { verificationToken, device: detectDevice() }, anonymous: true },
      ),
    ),

  getRecoveryDecision: (reference) =>
    call(() => apiRequest<RecoveryDecision>(`/recovery/${encodeURIComponent(reference)}/decision`)),
};

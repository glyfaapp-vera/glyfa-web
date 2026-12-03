// sign up, sign in and sessions against the staging API (Swagger: /api/v1/docs).
// recovery further down is still our proposal, the backend hasn't built it; it stays on the mock
// until 'recovery' is live in backendLive.ts. screens only see AuthApi

import { detectDevice, type DeviceType } from '@/lib/device';
import { getDeviceId } from '@/lib/deviceId';
import { readStoredSession } from '@/session/sessionStore';
import type { DeviceSession } from '@/types/auth';
import {
  AuthApiError,
  OTP_LOCK_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  type AuthApi,
  type AuthErrorCode,
  type AuthSession,
  type RecoveryCase,
  type RecoveryDecision,
  type RecoveryResult,
  type RecoveryStatus,
  type SendOtpResult,
  type SignedIn,
  type VerifyOtpResult,
} from '../authTypes';
import { apiRequest, HttpError, NetworkError } from '../http';
import { PasskeyNoMatchError } from '../securityTypes';
import { toTradeFields } from './trades';

// wire formats (ISO date strings), inside the { success, message, data } envelope http.ts unwraps

interface CodeSentResponse {
  phoneNumber?: string;
  expiresAt?: string;
  resendAvailableAt?: string;
  sendsRemainingThisHour?: number;
}

interface ApiUser {
  id: string;
  fullName: string;
  customName?: string | null;
  phoneNumber: string;
}

interface SignInResponse {
  accessToken: string;
  sessionId: string;
  expiresIn: number;
  user: ApiUser;
}

interface RegisterResponse {
  accessToken: string;
  expiresIn: number;
  session: { id: string };
  user: ApiUser;
}

interface ApiSession {
  id: string;
  device?: { platform?: string; model?: string; osVersion?: string; appVersion?: string; userAgent?: string };
  location?: { city?: string | null; region?: string | null; country?: string | null } | null;
  lastActiveAt: string;
  isCurrent: boolean;
}

/** any failure becomes an AuthApiError. also used by the other API clients */
export async function call<T>(
  request: () => Promise<T>,
  /** per-endpoint meaning of a status, e.g. 503 on "send code" means the SMS didn't go */
  byStatus: Partial<Record<number, AuthErrorCode>> = {},
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof AuthApiError || error instanceof PasskeyNoMatchError) throw error;
    if (error instanceof NetworkError) {
      throw new AuthApiError(error.timedOut ? 'timeout' : 'network', error.message);
    }
    if (error instanceof HttpError) {
      const mapped =
        // the backend sends error names ("Conflict"), not codes, so this goes by HTTP status
        byStatus[error.status] ??
        (error.status === 401
          ? 'unauthorized'
          : error.status === 403
            ? 'forbidden'
            : error.status === 404
              ? 'not-found'
              : 'server');
      throw new AuthApiError(mapped, error.message);
    }
    throw new AuthApiError('server', 'Something went wrong');
  }
}

const toSent = (response: CodeSentResponse | null): SendOtpResult => ({
  // staging only sends codes by text for now
  channel: 'sms',
  resendAvailableAt:
    Date.parse(response?.resendAvailableAt ?? '') || Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
});

/** what the backend records about this browser. same deviceId on every sign-in */
function thisDevice() {
  const device = detectDevice();
  return { deviceId: getDeviceId(), platform: 'web' as const, model: device.name, osVersion: device.os };
}

/** the name customers see, falling back to the first name */
function displayNameOf(user: ApiUser): string {
  return user.customName?.trim() || user.fullName.trim().split(/\s+/)[0] || user.fullName;
}

/**
 * wrong code: 400 with attemptsLeft. expired or no code waiting: 400/404 without it.
 * five wrong: 429 with lockedUntil. anything else is a real error
 */
async function checkCode<T>(request: () => Promise<T>): Promise<VerifyOtpResult<T>> {
  try {
    return { status: 'verified', value: await request() };
  } catch (error) {
    if (error instanceof HttpError) {
      const details = (error.details ?? {}) as { attemptsLeft?: number; lockedUntil?: string };
      if (error.status === 429) {
        const lockedUntil = Date.parse(details.lockedUntil ?? '') || Date.now() + OTP_LOCK_MINUTES * 60 * 1000;
        return { status: 'locked', lockedUntil };
      }
      if (error.status === 400 && typeof details.attemptsLeft === 'number' && details.attemptsLeft > 0) {
        return { status: 'wrong', attemptsRemaining: details.attemptsLeft };
      }
      // 409 on sign up = this code was already used
      if (error.status === 400 || error.status === 404 || error.status === 409) return { status: 'expired' };
    }
    return call(() => Promise.reject(error));
  }
}

const SEND_CODE_ERRORS: Partial<Record<number, AuthErrorCode>> = { 503: 'send-failed' };

function toDeviceSession(session: ApiSession): DeviceSession {
  const device = session.device ?? {};
  const fromAgent = device.userAgent ? detectDevice(device.userAgent, 0, undefined) : null;
  const isApp = device.platform === 'ios' || device.platform === 'android';
  const deviceType: DeviceType = isApp ? 'phone' : fromAgent?.type ?? 'computer';
  const deviceName = (isApp ? device.model : null) ?? fromAgent?.name ?? device.model ?? 'Unknown device';
  const place = session.location;
  return {
    id: session.id,
    deviceName,
    deviceType,
    location: place?.city || place?.region || place?.country || null,
    lastActiveAt: session.lastActiveAt,
    isCurrent: session.isCurrent,
  };
}

export const realAuthApi: AuthApi = {
  sendSignUpOtp: (phone) =>
    call(async () => {
      // initiate doesn't document what it returns for a taken number, so check first
      const check = await apiRequest<{ exists: boolean }>('/auth/signup/phone/check', {
        method: 'POST',
        body: { phoneNumber: phone },
        anonymous: true,
      });
      if (check.exists) throw new AuthApiError('already-registered', 'This number already has an account');
      const sent = await apiRequest<CodeSentResponse & { exists?: boolean }>('/auth/signup/phone/initiate', {
        method: 'POST',
        body: { phoneNumber: phone },
        anonymous: true,
      });
      if (sent?.exists) throw new AuthApiError('already-registered', 'This number already has an account');
      return toSent(sent);
    }, { ...SEND_CODE_ERRORS, 409: 'already-registered' }),

  sendSignInOtp: (phone) =>
    call(
      async () =>
        toSent(
          await apiRequest<CodeSentResponse>('/auth/signin/phone/initiate', {
            method: 'POST',
            body: { phoneNumber: phone },
            anonymous: true,
          }),
        ),
      SEND_CODE_ERRORS,
    ),

  verifySignUpCode: (phone, code) =>
    checkCode(async () => {
      const response = await apiRequest<{ verificationToken: string }>('/auth/signup/phone/verify', {
        method: 'POST',
        body: { phoneNumber: phone, otp: code },
        anonymous: true,
      });
      return response.verificationToken;
    }),

  signInWithCode: (phone, code) =>
    checkCode(async (): Promise<SignedIn> => {
      const response = await apiRequest<SignInResponse>('/auth/signin/phone/verify', {
        method: 'POST',
        body: { phoneNumber: phone, otp: code, device: thisDevice() },
        anonymous: true,
      });
      const displayName = displayNameOf(response.user);
      return {
        session: { token: response.accessToken, sessionId: response.sessionId, user: { displayName } },
        // TODO(backend): the previous sign-in (time and device) isn't returned yet
        summary: { displayName },
      };
    }),

  createAccount: (form, verificationToken) =>
    call(async (): Promise<AuthSession> => {
      const response = await apiRequest<RegisterResponse>('/auth/signup/register', {
        method: 'POST',
        body: {
          verificationToken,
          device: thisDevice(),
          fullName: form.fullName,
          customName: form.displayName,
          businessName: form.businessName,
          ...(await toTradeFields(form.trade)),
          location: { state: form.location, country: 'Nigeria' },
        },
        anonymous: true,
      });
      return {
        token: response.accessToken,
        sessionId: response.session.id,
        user: { displayName: displayNameOf(response.user) },
      };
    }),

  // TODO(backend): no sign-out endpoint yet, so end this session by id (asked Daniel to confirm)
  signOut: () =>
    call(async () => {
      const sessionId = readStoredSession()?.sessionId;
      if (sessionId) await apiRequest<unknown>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
    }),

  listSessions: () =>
    call(async () => (await apiRequest<{ sessions: ApiSession[] }>('/auth/sessions')).sessions.map(toDeviceSession)),

  signOutSession: (sessionId) =>
    call(async () => {
      await apiRequest<unknown>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
    }),

  signOutOtherSessions: () =>
    call(async () => {
      await apiRequest<unknown>('/auth/sessions/others', { method: 'DELETE' });
    }),

  // recovery: our proposal, not on the backend yet (see the README, "Account recovery")

  resendOtpByChannel: (phone, channel) =>
    call(async () =>
      toSent(
        await apiRequest<CodeSentResponse>('/auth/otp/resend', {
          method: 'POST',
          body: { phone, channel },
          anonymous: true,
        }),
      ),
    ),

  verifyRecoveryCode: (phone, code) =>
    checkCode(async () => {
      const response = await apiRequest<{ verificationToken: string }>('/auth/otp/verify', {
        method: 'POST',
        body: { phone, code },
        anonymous: true,
      });
      return response.verificationToken;
    }),

  uploadProofPhoto: (file) =>
    call(() => {
      const form = new FormData();
      form.append('file', file);
      // slow on mobile data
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
        await apiRequest<CodeSentResponse>(`/recovery/${encodeURIComponent(reference)}/otp`, {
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

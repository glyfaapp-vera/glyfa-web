// recovery below isn't on the backend yet, it stays on the mock until it ships

import { detectDevice, type DeviceType } from '@/lib/device';
import { getDeviceId } from '@/lib/deviceId';
import { getPasskey, type RequestOptionsJson } from '@/lib/passkey';
import { readStoredSession } from '@/session/sessionStore';
import type { DeviceSession } from '@/types/auth';
import {
  AuthApiError,
  OTP_LOCK_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  type AuthApi,
  type AuthErrorCode,
  type AuthSession,
  type GoogleChallenge,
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

// wire formats, dates are ISO strings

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
  refreshToken: string;
  sessionId: string;
  expiresIn: number;
  user: ApiUser;
}

interface RegisterResponse {
  accessToken: string;
  refreshToken: string;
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

/** maps any failure to AuthApiError. used by the other real clients too */
function retryAtOf(details: unknown): number | undefined {
  const { resendAvailableAt, lockedUntil } = (details ?? {}) as { resendAvailableAt?: string; lockedUntil?: string };
  return Date.parse(resendAvailableAt ?? lockedUntil ?? '') || undefined;
}

export async function call<T>(
  request: () => Promise<T>,
  /** per-endpoint overrides, like 503 -> 'send-failed' */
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
      // resend cooldown, hourly limit or a lock. the backend says until when
      if (error.status === 429 && !byStatus[429]) throw new AuthApiError('too-many', error.message, retryAtOf(error.details));
      const mapped =
        // backend sends error names, not codes, so go by status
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

/** deviceId stays the same across sign-ins */
export function thisDevice() {
  const device = detectDevice();
  return { deviceId: getDeviceId(), platform: 'web' as const, model: device.name, osVersion: device.os };
}

// passkey and Google sign-in both get this back and open a normal session
function signedInFrom(response: SignInResponse): SignedIn {
  const displayName = displayNameOf(response.user);
  return {
    session: { token: response.accessToken, refreshToken: response.refreshToken, sessionId: response.sessionId, user: { displayName } },
    summary: { displayName },
  };
}

/** customName, else first name */
function displayNameOf(user: ApiUser): string {
  return user.customName?.trim() || user.fullName.trim().split(/\s+/)[0] || user.fullName;
}

// wrong: 400 + attemptsLeft. expired or none pending: 400/404. locked: 429 + lockedUntil
export async function checkCode<T>(request: () => Promise<T>): Promise<VerifyOtpResult<T>> {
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
        session: { token: response.accessToken, refreshToken: response.refreshToken, sessionId: response.sessionId, user: { displayName } },
        // TODO(backend): previous sign-in isn't returned yet
        summary: { displayName },
      };
    }),

  // the browser shows the person their passkeys for glyfa; the server checks the signed
  // answer and opens a normal session. each challenge is single-use, so a retry starts over
  signInWithPasskey: () =>
    call(async (): Promise<SignedIn | null> => {
      const { challengeId, options } = await apiRequest<{ challengeId: string; options: RequestOptionsJson }>('/auth/signin/passkey/options', {
        method: 'POST',
        anonymous: true,
      });
      const assertion = await getPasskey(options);
      if (!assertion) return null;
      try {
        return signedInFrom(
          await apiRequest<SignInResponse>('/auth/signin/passkey/verify', {
            method: 'POST',
            body: { challengeId, response: assertion, device: thisDevice() },
            anonymous: true,
          }),
        );
      } catch (error) {
        // 401: the passkey isn't on any glyfa account (or was removed)
        if (error instanceof HttpError && error.status === 401) return null;
        throw error;
      }
    }),

  startGoogleSignIn: () =>
    call(() => apiRequest<GoogleChallenge>('/auth/signin/google/challenge', { method: 'POST', anonymous: true })),

  // the backend checks the token's signature, audience and nonce, then signs in the account
  // linked to that Google identity. it never matches by email
  signInWithGoogle: (challengeId, idToken) =>
    call(async (): Promise<SignedIn | null> => {
      try {
        return signedInFrom(
          await apiRequest<SignInResponse>('/auth/signin/google/verify', {
            method: 'POST',
            body: { challengeId, idToken, device: thisDevice() },
            anonymous: true,
          }),
        );
      } catch (error) {
        // 401: a bad token, or a Google account that isn't linked to anyone
        if (error instanceof HttpError && error.status === 401) return null;
        throw error;
      }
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
        refreshToken: response.refreshToken,
        sessionId: response.session.id,
        user: { displayName: displayNameOf(response.user) },
      };
    }),

  // TODO(backend): no sign-out endpoint yet, so delete this session by id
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

  // TODO(backend): recovery paths are proposed, see README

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

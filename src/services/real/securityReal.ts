// passkeys follow the backend's passkey guide (listPasskeys onwards).
// TODO(backend): getSecurity, setShortcut, setup-seen and app unlock are still proposed paths;
// they move onto /auth/security/methods and the calls below once the settings designs land

import { createPasskey, getPasskey, type CreationOptionsJson, type RequestOptionsJson } from '@/lib/passkey';
import { apiRequest } from '../http';
import type { GoogleChallenge } from '../authTypes';
import {
  PasskeyNoMatchError,
  type EndedSession,
  type GoogleLink,
  type Passkey,
  type SecurityApi,
  type SecurityCheck,
  type SecurityState,
} from '../securityTypes';
import { call, checkCode } from './authReal';

interface SignInMethods {
  phoneNumber: string;
  google: { enabled: boolean; email?: string | null };
  passkeys: Passkey[];
}

interface ApiSecurityCheck {
  challengeId: string;
  deliveryMode: 'whatsapp' | 'sms';
  expiresAt: string;
}

export const realSecurityApi: SecurityApi = {
  getSecurity: () => call(() => apiRequest<SecurityState>('/auth/security')),

  setShortcut: (kind, enabled) =>
    call(async () => {
      if (kind === 'passkey' && enabled) {
        const options = await apiRequest<CreationOptionsJson>('/auth/passkeys/register/options', { method: 'POST' });
        const credential = await createPasskey(options);
        if (!credential) throw new PasskeyNoMatchError();
        await apiRequest<void>('/auth/passkeys/register', { method: 'POST', body: credential });
        return apiRequest<SecurityState>('/auth/security');
      }
      // Google links through linkGoogle below. TODO(backend): Apple has no endpoints yet
      return apiRequest<SecurityState>(`/auth/security/shortcuts/${kind}`, { method: 'PUT', body: { enabled } });
    }),

  markSetupSeen: () => call(() => apiRequest<void>('/auth/security/setup-seen', { method: 'POST' })),

  unlockWithPasskey: () =>
    call(async () => {
      const options = await apiRequest<RequestOptionsJson>('/auth/passkeys/unlock/options', { method: 'POST' });
      const assertion = await getPasskey(options);
      if (!assertion) throw new PasskeyNoMatchError();
      await apiRequest<void>('/auth/passkeys/unlock', { method: 'POST', body: assertion });
    }),

  sendUnlockCode: (channel) =>
    call(() => apiRequest<{ channel: 'whatsapp' | 'sms' }>('/auth/unlock/code', { method: 'POST', body: { channel } })),

  verifyUnlockCode: (code) =>
    call(async () => {
      const result = await apiRequest<{ status: 'ok' | 'wrong' }>('/auth/unlock/verify', { method: 'POST', body: { code } });
      return result.status;
    }),

  endSessionAndLog: (sessionId) =>
    call(() => apiRequest<EndedSession>(`/auth/sessions/${encodeURIComponent(sessionId)}/end`, { method: 'POST' })),

  listPasskeys: () => call(async () => (await apiRequest<SignInMethods>('/auth/security/methods')).passkeys),

  startSecurityCheck: (action, channel) =>
    call(
      async (): Promise<SecurityCheck> => {
        const check = await apiRequest<ApiSecurityCheck>('/auth/security/challenges', {
          method: 'POST',
          body: channel === 'sms' ? { action, deliveryMode: 'sms' } : { action },
        });
        return { challengeId: check.challengeId, channel: check.deliveryMode, expiresAt: check.expiresAt };
      },
      { 503: 'send-failed' },
    ),

  // the verified challenge id is itself the one-time grant for the change
  verifySecurityCheck: (challengeId, code) =>
    checkCode(async () => {
      const verified = await apiRequest<{ challengeId: string }>('/auth/security/challenges/verify', {
        method: 'POST',
        body: { challengeId, otp: code },
      });
      return verified.challengeId;
    }),

  addPasskey: (grant, name) =>
    call(async () => {
      const { challengeId, options } = await apiRequest<{ challengeId: string; options: CreationOptionsJson }>(
        '/auth/security/passkeys/registration/options',
        { method: 'POST', body: name ? { name } : {} },
      );
      const credential = await createPasskey(options);
      if (!credential) throw new PasskeyNoMatchError();
      return apiRequest<Passkey>('/auth/security/passkeys/registration/verify', {
        method: 'POST',
        body: { challengeId, response: credential, securityChallengeId: grant, ...(name ? { name } : {}) },
      });
    }),

  removePasskey: (passkeyId, grant) =>
    call(async () => {
      await apiRequest<unknown>('/auth/security/passkeys', { method: 'DELETE', body: { passkeyId, securityChallengeId: grant } });
    }),

  getGoogleLink: () => call(async () => toGoogleLink((await apiRequest<SignInMethods>('/auth/security/methods')).google)),

  startGoogleLink: (grant) =>
    call(() => apiRequest<GoogleChallenge>('/auth/security/google/challenge', { method: 'POST', body: { securityChallengeId: grant } })),

  // the Google account's email and ID must not be on another glyfa account
  linkGoogle: (grant, challengeId, idToken) =>
    call(
      async () =>
        toGoogleLink(
          await apiRequest<SignInMethods['google']>('/auth/security/google/link', {
            method: 'POST',
            body: { challengeId, idToken, securityChallengeId: grant },
          }),
        ),
      { 409: 'google-taken' },
    ),

  unlinkGoogle: (grant) =>
    call(async () => {
      await apiRequest<unknown>('/auth/security/google/unlink', { method: 'POST', body: { securityChallengeId: grant } });
    }),
};

const toGoogleLink = (google: SignInMethods['google']): GoogleLink => ({ linked: google.enabled, email: google.email ?? null });

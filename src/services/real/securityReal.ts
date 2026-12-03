// TODO(backend): proposed paths, see README. server issues and verifies the WebAuthn options

import { createPasskey, getPasskey, type CreationOptionsJson, type RequestOptionsJson } from '@/lib/passkey';
import { apiRequest } from '../http';
import {
  PasskeyNoMatchError,
  type EndedSession,
  type SecurityApi,
  type SecurityState,
} from '../securityTypes';
import { call } from './authReal';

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
      // TODO(backend): Google/Apple need their own sign-in flow, not done for web yet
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
};

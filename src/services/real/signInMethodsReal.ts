// GET /auth/security/methods and the Google link calls, each behind a one-time phone code.
// TODO(backend): Apple has no endpoints, so it isn't offered here

import { pickGoogleAccount } from '@/lib/googleSignIn';
import { AuthApiError } from '../authTypes';
import { apiRequest } from '../http';
import type { SignInMethods, SignInMethodsApi } from '../signInMethodsTypes';
import { call } from './authReal';
import { realSecurityApi } from './securityReal';

interface ApiMethods {
  phoneNumber: string;
  google: { enabled: boolean; email?: string | null };
}

const toMethods = (api: ApiMethods): SignInMethods => ({
  phone: api.phoneNumber,
  apple: null,
  google: api.google.enabled ? { account: api.google.email ?? null, linkedAt: null, lastUsedAt: null } : null,
});

const getMethods = () => call(async () => toMethods(await apiRequest<ApiMethods>('/auth/security/methods')));

const appleMissing = () => new AuthApiError('server', 'Apple sign-in is not available yet');

export const realSignInMethodsApi: SignInMethodsApi = {
  kinds: ['google'],
  getMethods,

  startCheck: (kind, change, channel) => {
    if (kind === 'apple') return Promise.reject(appleMissing());
    return realSecurityApi.startSecurityCheck(change === 'link' ? 'link-google' : 'unlink-google', channel);
  },

  verifyCheck: (challengeId, code) => realSecurityApi.verifySecurityCheck(challengeId, code),

  async link(kind, grant) {
    if (kind === 'apple') throw appleMissing();
    let challengeId = '';
    const pick = await pickGoogleAccount(async () => {
      const challenge = await realSecurityApi.startGoogleLink(grant);
      challengeId = challenge.challengeId;
      return challenge.nonce;
    });
    if (!pick) return null;
    await realSecurityApi.linkGoogle(grant, challengeId, pick.idToken);
    return getMethods();
  },

  async unlink(kind, grant) {
    if (kind === 'apple') throw appleMissing();
    await realSecurityApi.unlinkGoogle(grant);
    return getMethods();
  },
};

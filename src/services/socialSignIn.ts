// M-58: Apple and Google as shortcuts. Google sign-in is live for accounts that already linked it;
// Apple and starting an account with Google have no backend yet (TODO(backend)), so they're mock only
// and hidden on the real backend

import { GOOGLE_CLIENT_ID } from '@/config';
import { pickGoogleAccount, type GooglePick } from '@/lib/googleSignIn';
import { authApi, type SignedIn } from './authApi';
import { isLive } from './backendLive';
import { MOCK_UNLINKED_GOOGLE_TOKEN, mockFakeSession } from './mock/authMock';

const live = isLive('auth');
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface GoogleAttempt extends GooglePick {
  challengeId: string;
}

export const socialSignIn = {
  /** needs the web client ID in the build */
  google: live ? GOOGLE_CLIENT_ID !== '' : true,
  apple: !live,
  /** start an account from a Google account that isn't linked (M-58.3) */
  googleSignUp: !live,

  /** Google's pop-up. null when they closed it. on mock, a made-up account: the second try is one with no glyfa account */
  async pickGoogle(another = false): Promise<GoogleAttempt | null> {
    if (!live) {
      await wait(500);
      return another
        ? { challengeId: 'google_mock', idToken: MOCK_UNLINKED_GOOGLE_TOKEN, name: 'Ada Bello', email: 'ada.bello@gmail.com' }
        : { challengeId: 'google_mock', idToken: 'mock-google', name: 'Ngozi Okafor', email: 'ngozi.hair@gmail.com' };
    }
    let challengeId = '';
    const pick = await pickGoogleAccount(async () => {
      const challenge = await authApi.startGoogleSignIn();
      challengeId = challenge.challengeId;
      return challenge.nonce;
    });
    return pick && { ...pick, challengeId };
  },

  /** null when that Google account isn't linked to any glyfa account (M-58.4) */
  signInWithGoogle: (attempt: GoogleAttempt): Promise<SignedIn | null> => authApi.signInWithGoogle(attempt.challengeId, attempt.idToken),

  /** mock only */
  async signInWithApple(): Promise<SignedIn | null> {
    await wait(700);
    return { session: mockFakeSession('Ngozi'), summary: { displayName: 'Ngozi', previousSignIn: null } };
  },
};

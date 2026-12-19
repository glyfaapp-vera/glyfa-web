// the code is 1234, like the other security checks. a second link to Google picks an account
// that's on another glyfa account

import { AuthApiError } from '../authTypes';
import type { SignInMethods, SignInMethodsApi } from '../signInMethodsTypes';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const KEY = 'glyfa.mock.signInMethods';
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const pending = new Set<string>();
const grants = new Set<string>();
let googleTries = 0;

function read(): SignInMethods {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as SignInMethods;
  } catch {
    // start again
  }
  return { phone: '+2348012345678', apple: { account: null, linkedAt: daysAgo(6), lastUsedAt: new Date().toISOString() }, google: null };
}

function write(next: SignInMethods): SignInMethods {
  window.localStorage.setItem(KEY, JSON.stringify(next));
  return structuredClone(next);
}

function spend(grant: string) {
  if (!grants.delete(grant)) throw new AuthApiError('unauthorized', 'Confirm with a code first');
}

export const mockSignInMethodsApi: SignInMethodsApi = {
  kinds: ['apple', 'google'],
  async getMethods() {
    await wait(300);
    return read();
  },
  async startCheck(kind, change, channel = 'whatsapp') {
    await wait(500);
    const challengeId = `check_${change}_${kind}_${Date.now()}`;
    pending.add(challengeId);
    return { challengeId, channel, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };
  },
  async verifyCheck(challengeId, code) {
    await wait(600);
    if (!pending.has(challengeId)) return { status: 'expired' };
    if (code !== '1234') return { status: 'wrong', attemptsRemaining: 4 };
    pending.delete(challengeId);
    grants.add(challengeId);
    return { status: 'verified', value: challengeId };
  },
  async link(kind, grant) {
    spend(grant);
    await wait(700);
    if (kind === 'google' && ++googleTries > 1) throw new AuthApiError('google-taken', 'This Google account is linked to another user');
    return write({ ...read(), [kind]: { account: kind === 'google' ? 'ngozi.hair@gmail.com' : null, linkedAt: new Date().toISOString(), lastUsedAt: null } });
  },
  async unlink(kind, grant) {
    spend(grant);
    await wait(500);
    return write({ ...read(), [kind]: null });
  },
};

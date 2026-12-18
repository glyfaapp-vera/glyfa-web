import type { SignInMethods, SignInMethodsApi } from '../signInMethodsTypes';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const KEY = 'glyfa.mock.signInMethods';
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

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

export const mockSignInMethodsApi: SignInMethodsApi = {
  async getMethods() {
    await wait(300);
    return read();
  },
  async link(kind) {
    await wait(700);
    return write({ ...read(), [kind]: { account: kind === 'google' ? 'ngozi.hair@gmail.com' : null, linkedAt: new Date().toISOString(), lastUsedAt: null } });
  },
  async unlink(kind) {
    await wait(500);
    return write({ ...read(), [kind]: null });
  },
};

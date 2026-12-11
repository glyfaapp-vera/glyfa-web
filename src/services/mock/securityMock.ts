// unlock code 1234 works. mockSecurityControls can fail the next passkey check
// or fake a platform authenticator

import { AuthApiError } from '../authTypes';
import { PasskeyNoMatchError, type GoogleLink, type Passkey, type SecurityApi, type SecurityState, type ShortcutKind } from '../securityTypes';
import { mockAuthApi } from './authMock';
import { mockBusinessApi } from './businessMock';

const STATE_KEY = 'glyfa.mock.security';
const NO_MATCH_KEY = 'glyfa.mock.passkeyNoMatch';
const PRETEND_KEY = 'glyfa.mock.pretendPasskey';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Stored {
  shortcuts: Record<ShortcutKind, boolean>;
  setupSeen: boolean;
  passkeys?: Passkey[];
  googleEmail?: string | null;
}

/** linking a Google token with this value fails as linked to someone else */
export const MOCK_TAKEN_GOOGLE_TOKEN = 'mock-taken-google';

const EMPTY: Stored = { shortcuts: { passkey: false, google: false, apple: false }, setupSeen: false, passkeys: [] };

// codes and grants for the security check: 1234 is right, like the unlock code
const pendingChecks = new Set<string>();
const grants = new Set<string>();

function read(): Stored {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Stored) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function write(next: Stored) {
  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function flag(key: string) {
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

export const mockSecurityControls = {
  setNextUnlockFails(fails: boolean) {
    try {
      window.localStorage.setItem(NO_MATCH_KEY, String(fails));
    } catch {
      // ignore
    }
  },
  getNextUnlockFails: () => flag(NO_MATCH_KEY),
  setPretendPasskey(on: boolean) {
    try {
      window.localStorage.setItem(PRETEND_KEY, String(on));
    } catch {
      // ignore
    }
  },
  getPretendPasskey: () => flag(PRETEND_KEY),
  reset() {
    write(EMPTY);
  },
};

async function snapshot(): Promise<SecurityState> {
  const { profile, viewer } = await mockBusinessApi.getProfile();
  const stored = read();
  return {
    shortcuts: stored.shortcuts,
    setupSeen: stored.setupSeen,
    displayName: viewer.displayName,
    businessName: profile.name ?? '',
    maskedPhone: '0803 *** 2233',
  };
}

export const mockSecurityApi: SecurityApi = {
  getSecurity: snapshot,

  async setShortcut(kind, enabled) {
    await wait(kind === 'passkey' && enabled ? 900 : 350);
    const stored = read();
    write({ ...stored, shortcuts: { ...stored.shortcuts, [kind]: enabled } });
    return snapshot();
  },

  async markSetupSeen() {
    await wait(150);
    write({ ...read(), setupSeen: true });
  },

  async unlockWithPasskey() {
    await wait(1100);
    if (flag(NO_MATCH_KEY)) throw new PasskeyNoMatchError();
  },

  async sendUnlockCode(channel = 'whatsapp') {
    await wait(500);
    return { channel };
  },

  async verifyUnlockCode(code) {
    await wait(600);
    return code === '1234' ? 'ok' : 'wrong';
  },

  async listPasskeys() {
    await wait(300);
    return read().passkeys ?? [];
  },

  async startSecurityCheck(action, channel = 'whatsapp') {
    await wait(500);
    const challengeId = `check_${action}_${Date.now()}`;
    pendingChecks.add(challengeId);
    return { challengeId, channel, expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString() };
  },

  async verifySecurityCheck(challengeId, code) {
    await wait(600);
    if (!pendingChecks.has(challengeId)) return { status: 'expired' };
    if (code !== '1234') return { status: 'wrong', attemptsRemaining: 4 };
    pendingChecks.delete(challengeId);
    grants.add(challengeId);
    return { status: 'verified', value: challengeId };
  },

  async addPasskey(grant, name = 'This device') {
    await wait(900);
    if (!grants.delete(grant)) throw new AuthApiError('unauthorized', 'Confirm with a code first');
    if (flag(NO_MATCH_KEY)) throw new PasskeyNoMatchError();
    const passkey: Passkey = { id: `pk_${Date.now()}`, name, backedUp: false, createdAt: new Date().toISOString(), lastUsedAt: null };
    const stored = read();
    write({ ...stored, passkeys: [...(stored.passkeys ?? []), passkey], shortcuts: { ...stored.shortcuts, passkey: true } });
    return passkey;
  },

  async removePasskey(passkeyId, grant) {
    await wait(400);
    if (!grants.delete(grant)) throw new AuthApiError('unauthorized', 'Confirm with a code first');
    const stored = read();
    const passkeys = (stored.passkeys ?? []).filter((passkey) => passkey.id !== passkeyId);
    write({ ...stored, passkeys, shortcuts: { ...stored.shortcuts, passkey: passkeys.length > 0 } });
  },

  async getGoogleLink() {
    await wait(300);
    return googleLinkOf(read());
  },

  async startGoogleLink(grant) {
    await wait(300);
    if (!grants.has(grant)) throw new AuthApiError('unauthorized', 'Confirm with a code first');
    return { challengeId: `google_link_${Date.now()}`, nonce: 'mock-nonce', expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString() };
  },

  async linkGoogle(grant, _challengeId, idToken) {
    await wait(600);
    if (!grants.delete(grant)) throw new AuthApiError('unauthorized', 'Confirm with a code first');
    if (idToken === MOCK_TAKEN_GOOGLE_TOKEN) throw new AuthApiError('google-taken', 'This Google account is linked to another user');
    const stored = read();
    const next = { ...stored, googleEmail: 'ngozi@example.com', shortcuts: { ...stored.shortcuts, google: true } };
    write(next);
    return googleLinkOf(next);
  },

  async unlinkGoogle(grant) {
    await wait(400);
    if (!grants.delete(grant)) throw new AuthApiError('unauthorized', 'Confirm with a code first');
    const stored = read();
    write({ ...stored, googleEmail: null, shortcuts: { ...stored.shortcuts, google: false } });
  },

  async endSessionAndLog(sessionId) {
    const sessions = await mockAuthApi.listSessions();
    const target = sessions.find((session) => session.id === sessionId);
    if (!target) throw new AuthApiError('server', 'Session not found');
    await mockAuthApi.signOutSession(sessionId);
    const { viewer } = await mockBusinessApi.getProfile();
    return { deviceName: target.deviceName, endedAt: new Date().toISOString(), actorName: viewer.displayName, actorRole: viewer.role };
  },
};

function googleLinkOf(stored: Stored): GoogleLink {
  return stored.shortcuts.google ? { linked: true, email: stored.googleEmail ?? null } : { linked: false, email: null };
}

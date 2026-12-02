// fake sign-in and security backend. off with VITE_USE_MOCK_API=false
//
// every shortcut starts off and "Make sign-in quick" hasn't been seen.
// unlock: the next passkey check passes unless the "Dev only" switch says it won't match.
// unlock code: 1234 works (same as sign-in), anything else is wrong.
// the passkey toggle is greyed out on browsers without Touch ID, Windows Hello or a fingerprint
// reader, unless the "Dev only" switch pretends there is one

import { AuthApiError } from '../authTypes';
import { PasskeyNoMatchError, type SecurityApi, type SecurityState, type ShortcutKind } from '../securityTypes';
import { mockAuthApi } from './authMock';
import { mockBusinessApi } from './businessMock';

const STATE_KEY = 'glyfa.mock.security';
const NO_MATCH_KEY = 'glyfa.mock.passkeyNoMatch';
const PRETEND_KEY = 'glyfa.mock.pretendPasskey';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Stored {
  shortcuts: Record<ShortcutKind, boolean>;
  setupSeen: boolean;
}

const EMPTY: Stored = { shortcuts: { passkey: false, google: false, apple: false }, setupSeen: false };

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

  async endSessionAndLog(sessionId) {
    const sessions = await mockAuthApi.listSessions();
    const target = sessions.find((session) => session.id === sessionId);
    if (!target) throw new AuthApiError('server', 'Session not found');
    await mockAuthApi.signOutSession(sessionId);
    const { viewer } = await mockBusinessApi.getProfile();
    return { deviceName: target.deviceName, endedAt: new Date().toISOString(), actorName: viewer.displayName, actorRole: viewer.role };
  },
};

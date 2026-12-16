// persisted session + an expiry event http.ts fires on 401
//
// TODO(backend): cookie or bearer? with an httpOnly cookie the token here can be a placeholder
// (requests already send credentials: 'include'). bearer in localStorage is simpler but any script can read it

import type { AuthSession } from '@/services/authTypes';

const STORAGE_KEY = 'glyfa.session';

export function readStoredSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (typeof parsed.token !== 'string' || typeof parsed.user?.displayName !== 'string') return null;
    return parsed as AuthSession;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: AuthSession | null) {
  try {
    if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage blocked, session just won't survive a refresh
  }
}

/** the session ended because the same person signed in on another phone (M-32.8) */
export interface SignedOutElsewhere {
  deviceName: string;
  /** ISO 8601 */
  at: string;
  /** staff are told to tell their owner; null for the owner themselves */
  ownerName: string | null;
}

/** the session ended because the owner removed them from the team (M-35.8) */
export interface RemovedFromTeam {
  removedFrom: string;
  ownerName: string;
}

export type SignedOutReason = SignedOutElsewhere | RemovedFromTeam;

const MOVED_KEY = 'glyfa.signedOutElsewhere';

/** kept for this tab until they leave the screen, so a refresh still explains it */
export function readSignedOutReason(): SignedOutReason | null {
  try {
    const raw = window.sessionStorage.getItem(MOVED_KEY);
    return raw ? (JSON.parse(raw) as SignedOutReason) : null;
  } catch {
    return null;
  }
}

export function clearSignedOutReason() {
  try {
    window.sessionStorage.removeItem(MOVED_KEY);
  } catch {
    // ignore
  }
}

type Listener = (reason: SignedOutReason | null) => void;
const expiredListeners = new Set<Listener>();

// returns unsubscribe
export function onSessionExpired(listener: Listener) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

// TODO(backend): http.ts calls this without a reason on any 401. once the API says a session was
// ended by a sign-in on another phone (and which phone), or by the owner removing them, pass it here so
// the signed-out screen can say why
export function notifySessionExpired(reason: SignedOutReason | null = null) {
  if (reason) {
    try {
      window.sessionStorage.setItem(MOVED_KEY, JSON.stringify(reason));
    } catch {
      // the screen just won't survive a refresh
    }
  }
  writeStoredSession(null);
  expiredListeners.forEach((listener) => listener(reason));
}

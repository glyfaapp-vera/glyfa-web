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

const MOVED_KEY = 'glyfa.signedOutElsewhere';

/** kept for this tab until "Sign in again", so a refresh still explains it */
export function readSignedOutElsewhere(): SignedOutElsewhere | null {
  try {
    const raw = window.sessionStorage.getItem(MOVED_KEY);
    return raw ? (JSON.parse(raw) as SignedOutElsewhere) : null;
  } catch {
    return null;
  }
}

export function clearSignedOutElsewhere() {
  try {
    window.sessionStorage.removeItem(MOVED_KEY);
  } catch {
    // ignore
  }
}

type Listener = (moved: SignedOutElsewhere | null) => void;
const expiredListeners = new Set<Listener>();

// returns unsubscribe
export function onSessionExpired(listener: Listener) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

// TODO(backend): http.ts calls this without a reason on any 401. once the API says a session was
// ended by a sign-in on another phone (and which phone), pass it here to show "You were signed out"
export function notifySessionExpired(moved: SignedOutElsewhere | null = null) {
  if (moved) {
    try {
      window.sessionStorage.setItem(MOVED_KEY, JSON.stringify(moved));
    } catch {
      // the screen just won't survive a refresh
    }
  }
  writeStoredSession(null);
  expiredListeners.forEach((listener) => listener(moved));
}

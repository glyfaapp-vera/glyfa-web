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

type Listener = () => void;
const expiredListeners = new Set<Listener>();

// returns unsubscribe
export function onSessionExpired(listener: Listener) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

export function notifySessionExpired() {
  writeStoredSession(null);
  expiredListeners.forEach((listener) => listener());
}

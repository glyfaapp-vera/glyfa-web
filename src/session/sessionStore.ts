// Where the signed-in session is kept between visits, plus a tiny event so the API
// layer can sign the user out when the backend says the session has expired.
//
// NOTE for the backend: if sessions use an httpOnly cookie, the token here can be a
// placeholder and the browser sends the cookie by itself (requests use
// credentials: 'include'). Storing a real bearer token in localStorage is simpler
// but readable by any script on the page.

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
    // Storage blocked: the session just won't survive a refresh.
  }
}

type Listener = () => void;
const expiredListeners = new Set<Listener>();

/** Called by the session provider; returns an unsubscribe function. */
export function onSessionExpired(listener: Listener) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

/** Called by the API layer on a 401 response. */
export function notifySessionExpired() {
  writeStoredSession(null);
  expiredListeners.forEach((listener) => listener());
}

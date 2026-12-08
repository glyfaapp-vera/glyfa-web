// access tokens last 15 minutes; the refresh token swaps for a new pair.
// refresh tokens are single-use and reusing one revokes the whole session, so only one
// refresh may ever be in flight: one per tab (a shared promise) and one across tabs (a
// Web Lock). a tab that waited on the lock checks whether another tab already refreshed
// and, if so, just uses the new token

import { API_TIMEOUT_MS, API_URL } from '@/config';
import { readStoredSession, writeStoredSession } from './sessionStore';

interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

let inFlight: Promise<boolean> | null = null;

/**
 * get a fresh access token after `staleToken` was turned down.
 * true when there's a new token to retry with, false when the session is over
 */
export function refreshSession(staleToken: string): Promise<boolean> {
  inFlight ??= withRefreshLock(() => refreshOnce(staleToken)).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

function withRefreshLock(run: () => Promise<boolean>): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('glyfa.session-refresh', run);
  }
  return run();
}

async function refreshOnce(staleToken: string): Promise<boolean> {
  const session = readStoredSession();
  if (!session) return false;
  // another tab refreshed while this one waited
  if (session.token !== staleToken) return true;
  if (!session.refreshToken) return false;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}/auth/token/refresh`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
      signal: controller.signal,
      credentials: 'include',
    });
    if (!response.ok) return false;
    const payload = (await response.json().catch(() => null)) as { data?: RefreshResponse } | RefreshResponse | null;
    const data = payload && 'data' in payload ? payload.data : (payload as RefreshResponse | null);
    if (!data?.accessToken || !data.refreshToken) return false;
    // only if this is still the same session (not signed out or replaced meanwhile)
    if (readStoredSession()?.refreshToken !== session.refreshToken) return readStoredSession() !== null;
    writeStoredSession({ ...session, token: data.accessToken, refreshToken: data.refreshToken, sessionId: data.sessionId ?? session.sessionId });
    return true;
  } catch {
    // offline or timed out: the session may still be fine, so don't end it over this
    throw new Error('refresh-unreachable');
  } finally {
    window.clearTimeout(timer);
  }
}

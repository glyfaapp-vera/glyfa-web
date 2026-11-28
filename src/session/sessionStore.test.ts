import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notifySessionExpired, onSessionExpired, readStoredSession, writeStoredSession } from './sessionStore';

beforeEach(() => window.localStorage.clear());

describe('session storage', () => {
  it('saves, reads and clears a session', () => {
    writeStoredSession({ token: 't1', user: { displayName: 'Ngozi' } });
    expect(readStoredSession()).toEqual({ token: 't1', user: { displayName: 'Ngozi' } });
    writeStoredSession(null);
    expect(readStoredSession()).toBeNull();
  });

  it('ignores broken or incomplete saved data instead of crashing', () => {
    window.localStorage.setItem('glyfa.session', '{not json');
    expect(readStoredSession()).toBeNull();
    window.localStorage.setItem('glyfa.session', JSON.stringify({ token: 't1' }));
    expect(readStoredSession()).toBeNull();
  });

  it('on expiry, clears the session and tells every listener', () => {
    writeStoredSession({ token: 't1', user: { displayName: 'Ngozi' } });
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = onSessionExpired(first);
    const stopSecond = onSessionExpired(second);

    notifySessionExpired();
    expect(readStoredSession()).toBeNull();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    stopFirst();
    notifySessionExpired();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    stopSecond();
  });
});

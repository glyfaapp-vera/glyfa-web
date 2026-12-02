import { beforeEach, describe, expect, it } from 'vitest';
import { clearLock, isLocked, isPasskeyOnHere, lockApp, markUnlocked, onLockChange, setPasskeyOnHere } from './lockStore';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('app lock', () => {
  it('never locks when the passkey is off on this device', () => {
    expect(isLocked()).toBe(false);
  });

  it('with the passkey on, a new browser session starts locked until unlocked', () => {
    setPasskeyOnHere(true);
    expect(isLocked()).toBe(true);
    markUnlocked();
    expect(isLocked()).toBe(false);
  });

  it('"Lock the app" locks straight away, even with the passkey off', () => {
    markUnlocked();
    lockApp();
    expect(isLocked()).toBe(true);
    markUnlocked();
    expect(isLocked()).toBe(false);
  });

  it('signing out clears the lock and the passkey flag', () => {
    setPasskeyOnHere(true);
    lockApp();
    clearLock();
    expect(isLocked()).toBe(false);
    expect(isPasskeyOnHere()).toBe(false);
  });

  it('tells listeners when the lock changes', () => {
    let calls = 0;
    const stop = onLockChange(() => calls++);
    lockApp();
    markUnlocked();
    stop();
    lockApp();
    expect(calls).toBe(2);
  });
});

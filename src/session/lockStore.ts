// app lock for passkey unlock. a passkey is per device, so the on/off flag is too.
// unlocking lasts for the browser session. only gates the screens, not the session

const PASSKEY_ON_KEY = 'glyfa.passkeyOn';
const UNLOCKED_KEY = 'glyfa.unlocked';
const LOCKED_KEY = 'glyfa.locked';

type Listener = () => void;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach((listener) => listener());

function get(storage: () => Storage, key: string) {
  try {
    return storage().getItem(key) === 'true';
  } catch {
    return false;
  }
}

function put(storage: () => Storage, key: string, on: boolean) {
  try {
    if (on) storage().setItem(key, 'true');
    else storage().removeItem(key);
  } catch {
    // storage blocked: the app just won't lock
  }
}

const local = () => window.localStorage;
const session = () => window.sessionStorage;

export function isLocked(): boolean {
  if (get(session, LOCKED_KEY)) return true;
  return get(local, PASSKEY_ON_KEY) && !get(session, UNLOCKED_KEY);
}

export const isPasskeyOnHere = () => get(local, PASSKEY_ON_KEY);

export function setPasskeyOnHere(on: boolean) {
  put(local, PASSKEY_ON_KEY, on);
  notify();
}

export function lockApp() {
  put(session, UNLOCKED_KEY, false);
  put(session, LOCKED_KEY, true);
  notify();
}

/** after unlocking, or right after signing in with a code */
export function markUnlocked() {
  put(session, LOCKED_KEY, false);
  put(session, UNLOCKED_KEY, true);
  notify();
}

/** on sign out: the next person to use this browser starts from sign-in, not unlock */
export function clearLock() {
  put(local, PASSKEY_ON_KEY, false);
  put(session, LOCKED_KEY, false);
  put(session, UNLOCKED_KEY, false);
  notify();
}

export function onLockChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

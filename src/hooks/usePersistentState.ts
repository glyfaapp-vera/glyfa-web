import { useCallback, useEffect, useState } from 'react';

/**
 * useState backed by sessionStorage, so a refresh mid-flow keeps the draft.
 * Per tab, gone when the tab closes. Don't put OTP codes in here.
 */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // full or blocked, draft just won't survive a refresh
    }
  }, [key, value]);

  const clear = useCallback(() => {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // ignore
    }
    setValue(initial);
    // callers usually pass a new `initial` each render, only key matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, setValue, clear] as const;
}

/** Seed a draft before its flow mounts, like right before navigating into recovery. */
export function writePersistentState<T>(key: string, value: T) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // flow just starts without the draft
  }
}

export function clearPersistentState(key: string) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

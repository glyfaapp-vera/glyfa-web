import { useCallback, useEffect, useState } from 'react';

/**
 * useState that survives a page refresh by saving to sessionStorage. Used for flow
 * drafts (phone number, form answers), so refreshing mid-flow keeps your place.
 * sessionStorage is per tab and is cleared when the tab closes. Never store codes here.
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
      // Storage full or blocked: the draft just won't survive a refresh.
    }
  }, [key, value]);

  const clear = useCallback(() => {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Nothing to clean up.
    }
    setValue(initial);
    // `initial` is a fresh object each render in most callers; the key is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, setValue, clear] as const;
}

/** Writes a draft for a flow that hasn't mounted yet (e.g. before navigating into recovery). */
export function writePersistentState<T>(key: string, value: T) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore: the flow will start without the draft.
  }
}

export function clearPersistentState(key: string) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore.
  }
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui/Toast';
import { toastCopy } from '@/data/authCopy';
import { authApi, type AuthSession } from '@/services/authApi';
import { clearLock, markUnlocked } from './lockStore';
import { onSessionExpired, readStoredSession, writeStoredSession } from './sessionStore';

interface SessionContextValue {
  session: AuthSession | null;
  startSession: (session: AuthSession) => void;
  /** server call is best effort, local session is always cleared */
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(readStoredSession);
  const toast = useToast();

  // 401 from the API layer: drop the session so the guards redirect
  useEffect(
    () =>
      onSessionExpired((moved) => {
        setSession(null);
        // a move to another phone gets its own screen instead
        if (!moved) toast({ tone: 'info', ...toastCopy.sessionExpired });
      }),
    [toast],
  );

  const startSession = useCallback((next: AuthSession) => {
    // they just proved it's them with a code
    markUnlocked();
    writeStoredSession(next);
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.signOut();
    } catch {
      // sign out locally anyway
    }
    clearLock();
    writeStoredSession(null);
    setSession(null);
  }, []);

  const value = useMemo(() => ({ session, startSession, signOut }), [session, startSession, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

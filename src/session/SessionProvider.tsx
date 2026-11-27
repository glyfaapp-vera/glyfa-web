import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui/Toast';
import { toastCopy } from '@/data/authCopy';
import { authApi, type AuthSession } from '@/services/authApi';
import { onSessionExpired, readStoredSession, writeStoredSession } from './sessionStore';

interface SessionContextValue {
  session: AuthSession | null;
  /** Saves a session after sign up, sign in or recovery. */
  startSession: (session: AuthSession) => void;
  /** Ends the session on the server (best effort) and forgets it here. */
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(readStoredSession);
  const toast = useToast();

  // The API layer reports an expired session (401); drop it so guards redirect.
  useEffect(
    () =>
      onSessionExpired(() => {
        setSession(null);
        toast({ tone: 'info', ...toastCopy.sessionExpired });
      }),
    [toast],
  );

  const startSession = useCallback((next: AuthSession) => {
    writeStoredSession(next);
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.signOut();
    } catch {
      // Still sign out locally if the server can't be reached.
    }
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

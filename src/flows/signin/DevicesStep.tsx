import { useEffect, useState } from 'react';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill, PillButton } from '@/components/ui/ListRow';
import { commonCopy, signInCopy } from '@/data/authCopy';
import { formatRelative } from '@/lib/time';
import { listSessions, signOutOtherSessions, signOutSession } from '@/services/authApi';
import type { DeviceSession } from '@/types/auth';

const copy = signInCopy.devices;

function describe(session: DeviceSession) {
  const when = session.isCurrent ? copy.activeNow : formatRelative(session.lastActiveAt);
  const parts = session.isCurrent
    ? [session.deviceName, session.location, when]
    : [session.location, when];
  return parts.filter(Boolean).join(' · ');
}

/** "Where you are signed in": every active session, with a way to end the others. */
export function DevicesStep() {
  const [sessions, setSessions] = useState<DeviceSession[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listSessions()
      .then((result) => {
        if (!cancelled) setSessions(result);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function handleSignOut(sessionId: string) {
    setBusyId(sessionId);
    setActionFailed(false);
    try {
      await signOutSession(sessionId);
      setSessions((previous) => previous?.filter((session) => session.id !== sessionId) ?? null);
    } catch {
      setActionFailed(true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSignOutAll() {
    setSigningOutAll(true);
    setActionFailed(false);
    try {
      await signOutOtherSessions();
      setSessions((previous) => previous?.filter((session) => session.isCurrent) ?? null);
    } catch {
      setActionFailed(true);
    } finally {
      setSigningOutAll(false);
    }
  }

  const hasOthers = sessions?.some((session) => !session.isCurrent) ?? false;

  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description} />

      {loadFailed ? (
        <>
          <Callout tone="error" live>
            {copy.loadFailed}
          </Callout>
          <Button
            variant="outline"
            fullWidth
            className="mt-6"
            onClick={() => {
              setLoadFailed(false);
              setReloadKey((key) => key + 1);
            }}
          >
            {copy.retry}
          </Button>
        </>
      ) : sessions === null ? (
        <p className="font-body text-[14px] text-[#5b6475]" role="status">
          Loading your devices…
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-2.5">
            {sessions.map((session) => (
              <li key={session.id}>
                <ListRow
                  title={session.isCurrent ? copy.thisDevice : session.deviceName}
                  description={describe(session)}
                  trailing={
                    session.isCurrent ? (
                      <Pill tone="success">{copy.thisDevice}</Pill>
                    ) : (
                      <PillButton
                        disabled={busyId !== null || signingOutAll}
                        aria-label={`${copy.signOut} ${session.deviceName}`}
                        onClick={() => void handleSignOut(session.id)}
                      >
                        {busyId === session.id ? '…' : copy.signOut}
                      </PillButton>
                    )
                  }
                />
              </li>
            ))}
          </ul>

          {actionFailed && (
            <Callout tone="error" live className="mt-5">
              {commonCopy.network}
            </Callout>
          )}

          <Button
            variant="outline"
            fullWidth
            className="mt-6"
            loading={signingOutAll}
            disabled={!hasOthers || busyId !== null}
            onClick={() => void handleSignOutAll()}
          >
            {copy.signOutAll}
          </Button>

          <AuthFootnote>{copy.footnote}</AuthFootnote>
        </>
      )}
    </div>
  );
}

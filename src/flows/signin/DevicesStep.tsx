import { useEffect, useState } from 'react';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { DeviceIcon } from '@/components/ui/DeviceIcon';
import { ListRow, Pill, PillButton } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { signInCopy, toastCopy } from '@/data/authCopy';
import { formatRelative } from '@/lib/time';
import { authApi } from '@/services/authApi';
import type { DeviceSession } from '@/types/auth';
import { requestErrorMessage } from '@/lib/requestErrorMessage';

const copy = signInCopy.devices;

function describe(session: DeviceSession) {
  const when = session.isCurrent ? copy.activeNow : formatRelative(session.lastActiveAt);
  const parts = session.isCurrent
    ? [session.deviceName, session.location, when]
    : [session.location, when];
  return parts.filter(Boolean).join(' · ');
}

/** "Where you are signed in": active sessions, can end the others */
export function DevicesStep() {
  const toast = useToast();
  const [sessions, setSessions] = useState<DeviceSession[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [actionFailed, setActionFailed] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    authApi
      .listSessions()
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

  async function handleSignOut(sessionId: string, deviceName: string) {
    setBusyId(sessionId);
    setActionFailed(null);
    try {
      await authApi.signOutSession(sessionId);
      setSessions((previous) => previous?.filter((session) => session.id !== sessionId) ?? null);
      toast(toastCopy.deviceSignedOut(deviceName));
    } catch (error) {
      setActionFailed(requestErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSignOutAll() {
    setSigningOutAll(true);
    setActionFailed(null);
    try {
      await authApi.signOutOtherSessions();
      setSessions((previous) => previous?.filter((session) => session.isCurrent) ?? null);
      toast(toastCopy.allDevicesSignedOut);
    } catch (error) {
      setActionFailed(requestErrorMessage(error));
    } finally {
      setSigningOutAll(false);
    }
  }

  const hasOthers = sessions?.some((session) => !session.isCurrent) ?? false;
  const { showSkeleton, showContent } = useSkeletonTiming(sessions === null && !loadFailed);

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
      ) : showSkeleton ? (
        <ListRowsSkeleton rows={3} withIcon />
      ) : !showContent || sessions === null ? null : (
        <SkeletonReveal>
          <ul className="flex flex-col gap-2.5">
            {sessions.map((session) => (
              <li key={session.id}>
                <ListRow
                  title={session.isCurrent ? copy.thisDevice(session.deviceType) : session.deviceName}
                  leading={<DeviceIcon type={session.deviceType} />}
                  description={describe(session)}
                  trailing={
                    session.isCurrent ? (
                      <Pill tone="success">{copy.thisDevice(session.deviceType)}</Pill>
                    ) : (
                      <PillButton
                        disabled={busyId !== null || signingOutAll}
                        aria-label={`${copy.signOut} ${session.deviceName}`}
                        onClick={() => void handleSignOut(session.id, session.deviceName)}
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
              {actionFailed}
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
        </SkeletonReveal>
      )}
    </div>
  );
}

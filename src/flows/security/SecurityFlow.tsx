import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill, PillButton } from '@/components/ui/ListRow';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { SECURITY_HERO_IMAGE_URL } from '@/data/assets';
import { securityCopy, securityHeroCopy, shortcutCopy } from '@/data/securityCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatDayTime, formatRelative } from '@/lib/time';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { authApi } from '@/services/authApi';
import { mockSecurityControls, securityApi, type EndedSession, type SecurityState, type ShortcutKind } from '@/services/securityApi';
import { lockApp, setPasskeyOnHere } from '@/session/lockStore';
import type { DeviceSession } from '@/types/auth';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { useFlowStep } from '../useFlowStep';
import { ShortcutList } from './ShortcutList';
import { ActionRow } from '@/components/ui/ListRow';
import { googleCopy } from '@/data/googleCopy';
import { TickIllustration } from './SecurityIcons';
import { usePasskeyAvailable } from './usePasskeyAvailable';

type SecurityStep = 'settings' | 'setup' | 'personal' | 'ended';

const SLUGS: Record<SecurityStep, string> = {
  settings: '',
  setup: 'setup',
  personal: 'personal',
  ended: 'ended',
};

export function SecurityFlow() {
  const navigate = useNavigate();
  const toast = useToast();
  const { step, goTo } = useFlowStep('/security', SLUGS);
  const passkeyAvailable = usePasskeyAvailable();
  const [state, setState] = useState<SecurityState | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<ShortcutKind | null>(null);
  const [ended, setEnded] = useState<EndedSession | null>(null);
  const { showSkeleton } = useSkeletonTiming(state === null && !failed);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setState(await securityApi.getSecurity());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (step === null) return <NotFoundPage />;

  async function changeShortcut(kind: ShortcutKind, enabled: boolean) {
    setBusy(kind);
    try {
      const next = await securityApi.setShortcut(kind, enabled);
      setState(next);
      if (kind === 'passkey') setPasskeyOnHere(next.shortcuts.passkey);
      toast(securityCopy.toasts.shortcutChanged(shortcutCopy[kind].title, enabled));
    } catch {
      toast({
        tone: 'error',
        ...(kind === 'passkey' && enabled ? securityCopy.toasts.passkeyFailed : securityCopy.toasts.shortcutFailed),
      });
    } finally {
      setBusy(null);
    }
  }

  const hero = { ...securityHeroCopy, imageUrl: SECURITY_HERO_IMAGE_URL };
  const onBack =
    step === 'settings' ? () => navigate('/app/more') : step === 'personal' ? () => goTo('settings') : undefined;

  let content;
  if (!state) {
    content = failed ? (
      <>
        <Callout tone="error" live>
          {securityCopy.personal.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4" onClick={() => void load()}>
          {securityCopy.personal.retry}
        </Button>
      </>
    ) : (
      showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
    );
  } else if (step === 'setup' || step === 'settings') {
    const setup = step === 'setup';
    const copy = setup ? securityCopy.setup : securityCopy.settings;
    content = (
      <div className={stepRootClass}>
        <AuthHeading title={copy.title} description={copy.description} />

        {setup && passkeyAvailable === false && (
          <Callout tone="notice" title={securityCopy.setup.noBiometricsTitle} className="mb-2.5">
            {securityCopy.setup.noBiometricsBody}
          </Callout>
        )}

        <ShortcutList
          values={state.shortcuts}
          passkeyAvailable={passkeyAvailable !== false}
          busy={busy}
          onChange={(kind, enabled) => void changeShortcut(kind, enabled)}
        />

        {!setup && (
          <ActionRow title={googleCopy.methods.row} description={googleCopy.methods.rowBody} onClick={() => navigate('/app/sign-in-methods')} className="mt-2.5" />
        )}

        {(passkeyAvailable !== false || !setup) && (
          <Callout tone="info" title={securityCopy.setup.extraCheckTitle} className="mt-2.5">
            {setup ? securityCopy.setup.extraCheckSetup : securityCopy.settings.extraCheckBody}
          </Callout>
        )}

        {setup ? (
          <StepActions>
            <Button
              fullWidth
              onClick={async () => {
                await securityApi.markSetupSeen().catch(() => undefined);
                navigate('/app', { replace: true });
              }}
            >
              {securityCopy.setup.continue}
            </Button>
          </StepActions>
        ) : (
          <div className="mt-6 flex flex-col gap-4">
            <Button
              variant="outline"
              fullWidth
              onClick={() => {
                lockApp();
                navigate('/unlock');
              }}
            >
              {securityCopy.settings.lock}
            </Button>
            <TextLink onClick={() => goTo('personal')}>{securityCopy.settings.someoneElse}</TextLink>
          </div>
        )}

        {mockSecurityControls && <DevControls />}
      </div>
    );
  } else if (step === 'personal') {
    content = (
      <PersonalStep
        onCancel={() => goTo('settings')}
        onEnded={(result) => {
          // the ended screen is the confirmation, no toast on top of it
          setEnded(result);
          goTo('ended', { replace: true });
        }}
      />
    );
  } else {
    content = ended ? (
      <div className={`${stepRootClass} text-center`}>
        <TickIllustration />
        <AuthHeading title={securityCopy.ended.title} description={securityCopy.ended.description} />
        <Callout tone="success" title={securityCopy.ended.loggedTitle} className="text-left">
          {securityCopy.ended.logged(ended.deviceName, formatDayTime(ended.endedAt), ended.actorName, ended.actorRole)}
        </Callout>
        <StepActions>
          <Button fullWidth onClick={() => goTo('settings', { replace: true })}>
            {securityCopy.ended.back}
          </Button>
        </StepActions>
      </div>
    ) : (
      // nothing ended this visit (refresh or typed URL)
      <Navigate to="/security" replace />
    );
  }

  return (
    <AuthLayout hero={hero} onBack={onBack} spacing={step === 'ended' ? 'centered' : 'compact'} pinActions>
      <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {content}
      </div>
    </AuthLayout>
  );
}

function PersonalStep({ onCancel, onEnded }: { onCancel: () => void; onEnded: (result: EndedSession) => void }) {
  const copy = securityCopy.personal;
  const [sessions, setSessions] = useState<DeviceSession[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [ending, setEnding] = useState(false);
  const [endFailed, setEndFailed] = useState<string | null>(null);
  const { showSkeleton } = useSkeletonTiming(sessions === null && !failed);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setSessions(await authApi.listSessions());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const others = sessions?.filter((session) => !session.isCurrent) ?? [];

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />

      {failed && (
        <>
          <Callout tone="error" live>
            {copy.loadFailed}
          </Callout>
          <Button variant="outline" fullWidth className="mt-4" onClick={() => void load()}>
            {copy.retry}
          </Button>
        </>
      )}
      {showSkeleton && <ListRowsSkeleton rows={3} />}

      {sessions && (
        <ul className="flex flex-col gap-2.5">
          {sessions.map((session) => {
            const isSelected = selected === session.id;
            return (
              <li key={session.id}>
                <ListRow
                  title={session.isCurrent ? copy.thisDevice : session.deviceName}
                  description={[
                    session.isCurrent ? session.deviceName : null,
                    session.location,
                    session.isCurrent ? copy.activeNow : formatRelative(session.lastActiveAt),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  className={isSelected ? 'border-[#0b0f19]' : undefined}
                  trailing={
                    session.isCurrent ? (
                      <Pill tone="success">{copy.thisDevice}</Pill>
                    ) : (
                      <PillButton
                        aria-pressed={isSelected}
                        aria-label={`${copy.end} ${session.deviceName}`}
                        disabled={ending}
                        className={isSelected ? 'bg-[#0b0f19] text-white hover:bg-[#0b0f19]' : undefined}
                        onClick={() => setSelected(isSelected ? null : session.id)}
                      >
                        {isSelected ? copy.selected : copy.end}
                      </PillButton>
                    )
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
      {sessions && others.length === 0 && <p className="font-body mt-3 text-[13px] text-[#5b6475]">{copy.noOthers}</p>}

      <Callout tone="notice" title={copy.loggedTitle} className="mt-4">
        {copy.loggedBody}
      </Callout>

      {endFailed && (
        <Callout tone="error" live className="mt-4">
          {endFailed}
        </Callout>
      )}

      <StepActions>
        <Button
          fullWidth
          disabled={!selected}
          loading={ending}
          onClick={async () => {
            if (!selected) return;
            setEnding(true);
            setEndFailed(null);
            try {
              onEnded(await securityApi.endSessionAndLog(selected));
            } catch (error) {
              setEndFailed(requestErrorMessage(error));
              setEnding(false);
            }
          }}
        >
          {copy.submit}
        </Button>
        <TextLink onClick={onCancel} disabled={ending} className="mt-1">
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

function DevControls() {
  const [pretend, setPretend] = useState(() => mockSecurityControls?.getPretendPasskey() ?? false);
  const [fails, setFails] = useState(() => mockSecurityControls?.getNextUnlockFails() ?? false);
  return (
    <div className="mt-8 rounded-[12px] border border-dashed border-[#98a2b3] p-3">
      <p className="font-body mb-2 text-[12px] text-[#5b6475]">{securityCopy.devOnly}</p>
      <label className="flex items-center justify-between py-1">
        <span className="font-body text-[12px] text-[#5b6475]">{securityCopy.devPretendPasskey}</span>
        <Switch
          checked={pretend}
          label={securityCopy.devPretendPasskey}
          onChange={(next) => {
            mockSecurityControls?.setPretendPasskey(next);
            setPretend(next);
            window.location.reload();
          }}
        />
      </label>
      <label className="flex items-center justify-between py-1">
        <span className="font-body text-[12px] text-[#5b6475]">{securityCopy.devNextFails}</span>
        <Switch
          checked={fails}
          label={securityCopy.devNextFails}
          onChange={(next) => {
            mockSecurityControls?.setNextUnlockFails(next);
            setFails(next);
          }}
        />
      </label>
    </div>
  );
}

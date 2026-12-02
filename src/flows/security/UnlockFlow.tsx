import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { SECURITY_HERO_IMAGE_URL } from '@/data/assets';
import { securityCopy, securityHeroCopy } from '@/data/securityCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PasskeyNoMatchError, securityApi, UNLOCK_CODE_LENGTH, type SecurityState } from '@/services/securityApi';
import { isLocked, isPasskeyOnHere, markUnlocked } from '@/session/lockStore';
import { useSession } from '@/session/SessionProvider';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { useFlowStep } from '../useFlowStep';
import { TickIllustration } from './SecurityIcons';
import { FaceIdGlyph, type FaceIdStatus } from '@/components/ui/FaceIdGlyph';

type UnlockStep = 'unlock' | 'no-match' | 'code' | 'done';

/** how long the check or the red shake stays up before the next screen */
const RESULT_PAUSE_MS = 750;
const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const SLUGS: Record<UnlockStep, string> = {
  unlock: '',
  'no-match': 'no-match',
  code: 'code',
  done: 'done',
};

// the locked app: Face ID or fingerprint (a passkey), or a one-time code. glyfa stays locked until
// one of them passes
export function UnlockFlow() {
  const navigate = useNavigate();
  const { session } = useSession();
  const { step, goTo } = useFlowStep('/unlock', SLUGS);
  const [state, setState] = useState<SecurityState | null>(null);
  const [checking, setChecking] = useState(false);
  const [via, setVia] = useState<'passkey' | 'code'>('passkey');
  const [glyph, setGlyph] = useState<FaceIdStatus>('idle');
  // checked once on arrival: unlocking releases the lock before "You're in" shows
  const [lockedOnArrival] = useState(isLocked);

  useEffect(() => {
    let cancelled = false;
    securityApi
      .getSecurity()
      .then((result) => {
        if (!cancelled) setState(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (step === null) return <NotFoundPage />;
  if (!session) return <Navigate to="/signin" replace />;
  // nothing to unlock (an old tab, a typed address)
  if (step !== 'done' && !lockedOnArrival) return <Navigate to="/app" replace />;

  const passkeyOn = isPasskeyOnHere();
  const name = state?.displayName ?? session.user.displayName;

  // the glyph scans while the browser's Face ID or fingerprint prompt is open, then shows the
  // result for a moment before the next screen
  async function tryPasskey() {
    setChecking(true);
    setGlyph('scanning');
    try {
      await securityApi.unlockWithPasskey();
      markUnlocked();
      setVia('passkey');
      setGlyph('success');
      await pause(RESULT_PAUSE_MS);
      goTo('done', { replace: true });
    } catch (error) {
      setGlyph('error');
      await pause(RESULT_PAUSE_MS);
      if (error instanceof PasskeyNoMatchError && step !== 'no-match') goTo('no-match');
    } finally {
      setChecking(false);
    }
  }

  let content;
  switch (step) {
    case 'unlock':
      content = (
        <div className={`${stepRootClass} text-center`}>
          <FaceIdGlyph status={glyph} className="mx-auto mb-5" />
          <AuthHeading title={securityCopy.unlock.title(name)} description={state?.businessName} />
          <StepActions>
            {passkeyOn && (
              <Button fullWidth loading={checking} onClick={() => void tryPasskey()}>
                {securityCopy.unlock.withPasskey}
              </Button>
            )}
            <Button variant={passkeyOn ? 'outline' : 'primary'} fullWidth disabled={checking} onClick={() => goTo('code')}>
              {securityCopy.unlock.withCode}
            </Button>
            <p className="font-body text-[11.5px] leading-[1.5] text-[#5b6475]">{securityCopy.unlock.footnote}</p>
          </StepActions>
        </div>
      );
      break;
    case 'no-match':
      content = (
        <div className={`${stepRootClass} text-center`}>
          {/* pink until they try again; dark while scanning, so the band shows */}
          <FaceIdGlyph status={glyph} tone={glyph === 'scanning' || glyph === 'success' ? 'dark' : 'fail'} className="mx-auto mb-5" />
          <AuthHeading title={securityCopy.noMatch.title} description={securityCopy.noMatch.description} />
          <Callout tone="error" live title={securityCopy.noMatch.calloutTitle} className="text-left">
            {securityCopy.noMatch.calloutBody}
          </Callout>
          <StepActions>
            <Button fullWidth loading={checking} onClick={() => void tryPasskey()}>
              {securityCopy.noMatch.retry}
            </Button>
            <Button variant="outline" fullWidth disabled={checking} onClick={() => goTo('code')}>
              {securityCopy.noMatch.withCode}
            </Button>
          </StepActions>
        </div>
      );
      break;
    case 'code':
      content = (
        <CodeStep
          maskedPhone={state?.maskedPhone ?? ''}
          onUnlocked={() => {
            markUnlocked();
            setVia('code');
            goTo('done', { replace: true });
          }}
        />
      );
      break;
    case 'done':
      content = (
        <div className={`${stepRootClass} text-center`}>
          <TickIllustration />
          <AuthHeading title={securityCopy.done.title} description={securityCopy.done.description(name)} />
          <Callout tone="success" title={securityCopy.done.calloutTitle} className="text-left">
            {via === 'code' ? securityCopy.done.viaCode : securityCopy.done.viaPasskey}
          </Callout>
          <StepActions>
            <Button fullWidth onClick={() => navigate('/app', { replace: true })}>
              {securityCopy.done.goHome}
            </Button>
          </StepActions>
        </div>
      );
      break;
    default: {
      const unhandled: never = step;
      content = unhandled;
    }
  }

  return (
    <AuthLayout
      hero={{ ...securityHeroCopy, imageUrl: SECURITY_HERO_IMAGE_URL }}
      onBack={step === 'code' ? () => goTo('unlock') : undefined}
      spacing={step === 'code' ? 'compact' : 'centered'}
      pinActions
    >
      <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {content}
      </div>
    </AuthLayout>
  );
}

function CodeStep({ maskedPhone, onUnlocked }: { maskedPhone: string; onUnlocked: () => void }) {
  const toast = useToast();
  const copy = securityCopy.code;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);

  // the code goes out on WhatsApp as the screen opens
  useEffect(() => {
    void securityApi.sendUnlockCode('whatsapp').catch(() => undefined);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking || code.length !== UNLOCK_CODE_LENGTH) return;
    setChecking(true);
    setError(null);
    try {
      const result = await securityApi.verifyUnlockCode(code);
      if (result === 'ok') {
        onUnlocked();
        return;
      }
      setError(copy.wrong);
    } catch (failure) {
      setError(requestErrorMessage(failure));
    }
    setChecking(false);
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <TextField
        label={copy.label}
        isCodeInput
        autoFocus
        maxLength={UNLOCK_CODE_LENGTH}
        value={code}
        onChange={(event) => {
          setCode(event.target.value.replace(/\D/g, '').slice(0, UNLOCK_CODE_LENGTH));
          setError(null);
        }}
        hasError={Boolean(error)}
        helperText={error ?? (maskedPhone ? copy.sentTo(maskedPhone) : undefined)}
      />
      <StepActions>
        <Button type="submit" fullWidth loading={checking} disabled={code.length !== UNLOCK_CODE_LENGTH}>
          {copy.submit}
        </Button>
        <TextLink
          className="mt-1"
          disabled={resending}
          onClick={async () => {
            setResending(true);
            try {
              await securityApi.sendUnlockCode('sms');
              toast(copy.resent);
            } catch (failure) {
              setError(requestErrorMessage(failure));
            } finally {
              setResending(false);
            }
          }}
        >
          {copy.resend}
        </TextLink>
      </StepActions>
    </form>
  );
}

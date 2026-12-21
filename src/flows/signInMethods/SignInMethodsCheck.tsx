// M-58.5 and 58.6 behind M-59: linking or unlinking Apple or Google needs "Confirm it's you"
// and a fresh code first. a link then asks for the account in a pop-up, which needs its own
// press or the browser blocks it. TODO(design): that last step isn't drawn yet

import { useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { STEP_UP_HERO_IMAGE_URL } from '@/data/assets';
import { googleCopy } from '@/data/googleCopy';
import { stepUpCopy, stepUpHeroCopy } from '@/data/stepUpCopy';
import { GooglePopupBlockedError } from '@/lib/googleSignIn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatTime } from '@/lib/time';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError, type VerifyOtpResult } from '@/services/authTypes';
import type { SecurityCheck } from '@/services/securityTypes';
import { signInMethodsApi, type LinkKind } from '@/services/signInMethodsApi';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { StepUpCode, StepUpConfirm, type CodeCheck } from '../shared/StepUpSteps';
import { useFlowStep } from '../useFlowStep';
import appleLogo from '@/assets/brands/apple.svg';
import googleLogo from '@/assets/brands/google-g.svg';

type CheckStep = 'confirm' | 'code' | 'account';
const SLUGS: Record<CheckStep, string> = { confirm: 'confirm', code: 'code', account: 'account' };
const BASE = '/app/sign-in-methods';
const copy = googleCopy.check;

export const NAMES: Record<LinkKind, string> = { apple: googleCopy.apple, google: googleCopy.google };
export const LOGOS: Record<LinkKind, string> = { apple: appleLogo, google: googleLogo };

/** carried from step to step in the history entry, so Back and refresh keep it */
export interface CheckState {
  kind: LinkKind;
  change: 'link' | 'unlink';
  /** "+234 810 994 8221" */
  phone: string;
}

/** where the list page sends a change */
export const checkPath = (state: CheckState) => ({ to: `${BASE}/${SLUGS.confirm}`, state });

/** words for a failed link or unlink */
export function changeErrorMessage(error: unknown): string {
  if (error instanceof GooglePopupBlockedError) return googleCopy.blocked;
  if (error instanceof AuthApiError && error.code === 'google-taken') return copy.taken;
  return requestErrorMessage(error);
}

function codeCheck(result: VerifyOtpResult<string>): CodeCheck<string> {
  if (result.status === 'verified') return { passed: result.value };
  if (result.status === 'wrong') return { wrong: copy.wrong(result.attemptsRemaining) };
  if (result.status === 'locked') return { wrong: copy.locked(formatTime(new Date(result.lockedUntil).toISOString())) };
  return { wrong: copy.expired };
}

export function SignInMethodsCheck() {
  const navigate = useNavigate();
  const toast = useToast();
  const { step, goTo } = useFlowStep<CheckStep>(BASE, SLUGS);
  const state = useLocation().state as CheckState | null;
  const check = useRef<SecurityCheck | null>(null);
  // the one-time grant from the code. lost on refresh, which sends them back to confirm
  const [grant, setGrant] = useState<string | null>(null);

  if (step === null) return <NotFoundPage />;
  if (!state || !signInMethodsApi.kinds.includes(state.kind)) return <Navigate to={BASE} replace />;
  if (step === 'account' && !grant) return <Navigate to={`${BASE}/${SLUGS.confirm}`} state={state} replace />;

  const { kind, change, phone } = state;
  const name = NAMES[kind];
  const go = (target: CheckStep, replace = false) => navigate(`${BASE}/${SLUGS[target]}`, { state, replace });
  const leave = () => navigate(BASE, { replace: true });
  const finished = () => {
    toast({ title: change === 'link' ? googleCopy.methods.linkedToast(name) : googleCopy.methods.unlinkedToast(name) });
    leave();
  };

  let content;
  switch (step) {
    case 'confirm':
      content = <StepUpConfirm<string> description={copy.why(change, name)} onPassed={() => undefined} onFailed={() => undefined} onCode={() => go('code')} onCancel={leave} />;
      break;
    case 'code':
      content = (
        <StepUpCode
          maskedPhone={phone}
          send={async (channel) => {
            check.current = await signInMethodsApi.startCheck(kind, change, channel);
          }}
          verify={async (code) => (check.current ? codeCheck(await signInMethodsApi.verifyCheck(check.current.challengeId, code)) : { wrong: copy.expired })}
          onPassed={async (pass) => {
            if (change === 'link') {
              setGrant(pass);
              go('account', true);
              return;
            }
            // unlinking needs nothing more
            try {
              await signInMethodsApi.unlink(kind, pass);
              finished();
            } catch (error) {
              toast({ tone: 'error', title: googleCopy.methods.failed, description: changeErrorMessage(error) });
              leave();
            }
          }}
        />
      );
      break;
    case 'account':
      content = <AccountStep kind={kind} grant={grant!} onLinked={finished} onCancel={leave} />;
      break;
    default: {
      const unhandled: never = step;
      content = unhandled;
    }
  }

  return (
    <AuthLayout
      hero={{ ...stepUpHeroCopy, imageUrl: STEP_UP_HERO_IMAGE_URL }}
      onBack={step === 'code' ? () => goTo('confirm') : step === 'confirm' ? leave : undefined}
      spacing={step === 'code' ? 'compact' : 'centered'}
      pinActions
    >
      <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {content}
      </div>
    </AuthLayout>
  );
}

function AccountStep({ kind, grant, onLinked, onCancel }: { kind: LinkKind; grant: string; onLinked: () => void; onCancel: () => void }) {
  const name = NAMES[kind];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick() {
    setBusy(true);
    setError(null);
    try {
      // null: they closed the window, so they can try again
      if (await signInMethodsApi.link(kind, grant)) {
        onLinked();
        return;
      }
    } catch (failure) {
      setError(changeErrorMessage(failure));
    }
    setBusy(false);
  }

  return (
    <div className={`${stepRootClass} text-center`}>
      <img src={LOGOS[kind]} alt="" aria-hidden="true" className="mx-auto mb-5 h-12 w-12" />
      <AuthHeading title={copy.pickTitle(name)} description={copy.pickBody(name)} />
      <Callout tone="success" title={stepUpCopy.change.passedTitle} className="text-left">
        {stepUpCopy.change.passedBody.code}
      </Callout>
      {error && (
        <Callout tone="error" live className="mt-4 text-left">
          {error}
        </Callout>
      )}
      <StepActions>
        <Button fullWidth loading={busy} onClick={() => void pick()}>
          {copy.pick}
        </Button>
        <TextLink className="mt-1" disabled={busy} onClick={onCancel}>
          {stepUpCopy.confirm.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

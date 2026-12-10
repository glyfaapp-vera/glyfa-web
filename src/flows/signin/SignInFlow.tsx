import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AUTH_HERO_IMAGE_URL, STAFF_SIGNIN_HERO_IMAGE_URL } from '@/data/assets';
import { staffHeroCopy } from '@/data/staffSignInCopy';
import { heroCopy, signInCopy } from '@/data/authCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { formatPhoneForDisplay } from '@/lib/phone';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { authApi, type SignedIn } from '@/services/authApi';
import { useSession } from '@/session/SessionProvider';
import type { SignInStep } from '@/types/auth';
import { prepareRecovery } from '../recovery/startRecovery';
import { OtpStep } from '../shared/OtpStep';
import { OtherPhoneStep } from '../staff/OtherPhoneStep';
import { DRAFT_KEY, EMPTY_DRAFT, missingRequirement, type SignInDraft } from './signInRules';
import { useFlowStep } from '../useFlowStep';
import { DevicesStep } from './DevicesStep';
import { SignedInStep } from './SignedInStep';
import { SignInPhoneStep } from './SignInPhoneStep';

const SLUGS: Record<SignInStep, string> = {
  phone: '',
  otp: 'code',
  'signed-in': 'welcome-back',
  'other-phone': 'other-phone',
  devices: 'devices',
};


export function SignInFlow() {
  const navigate = useNavigate();
  const { session, startSession } = useSession();
  const { step, goTo, pathFor } = useFlowStep('/signin', SLUGS);
  const [draft, setDraft, clearDraft] = usePersistentState<SignInDraft>(DRAFT_KEY, EMPTY_DRAFT);
  // staff signed in on another phone: held here, not saved, until they choose to take over
  const [pending, setPending] = useState<SignedIn | null>(null);

  // let go of it once they've moved on (Welcome back, or Back to the number)
  useEffect(() => {
    if (step !== 'other-phone' && step !== 'otp') setPending(null);
  }, [step]);

  if (step === null) return <NotFoundPage />;
  if (step === 'other-phone' && !pending) return <Navigate to={session ? '/app' : pathFor('phone')} replace />;

  // summary is also set right after verifying, which moves on to Welcome back
  if (session && step === 'phone') return <Navigate to="/app" replace />;
  if (session && step === 'otp') {
    return <Navigate to={draft.summary ? pathFor('signed-in') : '/app'} replace />;
  }

  const fallback = missingRequirement(step, draft, Boolean(session));
  if (fallback) return <Navigate to={pathFor(fallback)} replace />;

  function handleSignedIn(signedIn: SignedIn) {
    if (signedIn.otherPhone) {
      setPending(signedIn);
      goTo('other-phone', { replace: true });
      return;
    }
    startOnThisPhone(signedIn);
  }

  // pending stays set until the page has moved on, or the guard above would send them to /app
  function startOnThisPhone({ session: newSession, summary }: SignedIn) {
    setDraft((previous) => ({ ...previous, otpSession: null, summary }));
    startSession(newSession);
    // replace so Back from "Welcome back" skips the used code
    goTo('signed-in', { replace: true });
  }

  const back: Record<SignInStep, (() => void) | undefined> = {
    phone: () => navigate('/signup/welcome'),
    otp: () => goTo('phone'),
    'signed-in': undefined,
    'other-phone': () => {
      setPending(null);
      goTo('phone');
    },
    devices: () => goTo('signed-in'),
  };

  function renderStep(current: SignInStep) {
    switch (current) {
      case 'phone':
        return (
          <SignInPhoneStep
            initialValue={draft.phoneInput}
            onCreateAccount={() => navigate('/signup/welcome')}
            onChangedNumber={(phone) =>
              navigate(prepareRecovery({ phone, startAt: 'overview', returnTo: pathFor('phone') }))
            }
            onCodeSent={({ phoneInput, e164, result }) => {
              setDraft((previous) => ({
                ...previous,
                phoneInput,
                e164,
                otpSession: { channel: result.channel, resendAt: result.resendAvailableAt },
              }));
              goTo('otp');
            }}
          />
        );

      case 'otp': {
        const otpSession = draft.otpSession;
        if (!otpSession) return null;
        const startRecovery = (startAt: 'cant-get-code' | 'overview') =>
          navigate(prepareRecovery({ phone: draft.e164, startAt, returnTo: pathFor('otp') }));
        return (
          <OtpStep
            key={otpSession.resendAt}
            phoneDisplay={formatPhoneForDisplay(draft.e164)}
            initialChannel={otpSession.channel}
            initialResendAt={otpSession.resendAt}
            submitLabel={signInCopy.otpSubmit}
            onResend={() => authApi.sendSignInOtp(draft.e164)}
            verify={(code) => authApi.signInWithCode(draft.e164, code)}
            onVerified={handleSignedIn}
            onChangeNumber={() => goTo('phone')}
            onCantGetCode={() => startRecovery('cant-get-code')}
            onLostNumber={() => startRecovery('overview')}
          />
        );
      }

      case 'signed-in':
        return (
          <SignedInStep
            summary={draft.summary ?? { displayName: session?.user.displayName ?? '', previousSignIn: null }}
            onOpenBusiness={() => {
              clearDraft();
              navigate('/app', { replace: true });
            }}
            onSeeDevices={() => goTo('devices')}
          />
        );

      case 'other-phone':
        return pending?.otherPhone ? (
          <OtherPhoneStep
            otherPhone={pending.otherPhone}
            onConfirm={() => startOnThisPhone(pending)}
            onCancel={() => {
              setPending(null);
              goTo('phone');
            }}
          />
        ) : null;

      case 'devices':
        return <DevicesStep />;

      default: {
        const unhandled: never = current;
        return unhandled;
      }
    }
  }

  return (
    <AuthLayout
      hero={
        step === 'other-phone'
          ? { ...staffHeroCopy, imageUrl: STAFF_SIGNIN_HERO_IMAGE_URL }
          : { ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }
      }
      onBack={back[step]}
    >
      <div key={step} className="animate-step">
        {renderStep(step)}
      </div>
    </AuthLayout>
  );
}

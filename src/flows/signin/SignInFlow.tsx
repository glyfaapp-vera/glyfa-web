import { Navigate, useNavigate } from 'react-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, signInCopy } from '@/data/authCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { formatPhoneForDisplay } from '@/lib/phone';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { authApi, type SignInSummary } from '@/services/authApi';
import { useSession } from '@/session/SessionProvider';
import type { OtpChannel, SignInStep } from '@/types/auth';
import { prepareRecovery } from '../recovery/startRecovery';
import { OtpStep } from '../shared/OtpStep';
import { useFlowStep } from '../useFlowStep';
import { DevicesStep } from './DevicesStep';
import { SignedInStep } from './SignedInStep';
import { SignInPhoneStep } from './SignInPhoneStep';

/** Address of each step. The first screen is /signin itself. */
const SLUGS: Record<SignInStep, string> = {
  phone: '',
  otp: 'code',
  'signed-in': 'welcome-back',
  devices: 'devices',
};

const DRAFT_KEY = 'glyfa.signin';

interface SignInDraft {
  phoneInput: string;
  e164: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  summary: SignInSummary | null;
}

const EMPTY_DRAFT: SignInDraft = { phoneInput: '', e164: '', otpSession: null, summary: null };

export function SignInFlow() {
  const navigate = useNavigate();
  const { session, startSession } = useSession();
  const { step, goTo, pathFor } = useFlowStep('/signin', SLUGS);
  const [draft, setDraft, clearDraft] = usePersistentState<SignInDraft>(DRAFT_KEY, EMPTY_DRAFT);

  if (step === null) return <NotFoundPage />;

  // Already signed in: skip the phone and code screens. Straight after verifying a code,
  // the summary is set too, so the code screen hands over to "Welcome back".
  if (session && step === 'phone') return <Navigate to="/app" replace />;
  if (session && step === 'otp') {
    return <Navigate to={draft.summary ? pathFor('signed-in') : '/app'} replace />;
  }

  const fallback = missingRequirement(step, draft, Boolean(session));
  if (fallback) return <Navigate to={pathFor(fallback)} replace />;

  async function handleVerified(verificationToken: string) {
    const { session: newSession, summary } = await authApi.completeSignIn(verificationToken);
    setDraft((previous) => ({ ...previous, otpSession: null, summary }));
    startSession(newSession);
    // Replace: Back from "Welcome back" shouldn't return to a used code.
    goTo('signed-in', { replace: true });
  }

  // The design has no progress bar in sign in, only "‹ Back".
  const back: Record<SignInStep, (() => void) | undefined> = {
    phone: () => navigate('/signup/welcome'),
    otp: () => goTo('phone'),
    'signed-in': undefined,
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
            e164={draft.e164}
            phoneDisplay={formatPhoneForDisplay(draft.e164)}
            initialChannel={otpSession.channel}
            initialResendAt={otpSession.resendAt}
            submitLabel={signInCopy.otpSubmit}
            onResend={() => authApi.sendSignInOtp(draft.e164)}
            onVerified={handleVerified}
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

      case 'devices':
        return <DevicesStep />;

      default: {
        const unhandled: never = current;
        return unhandled;
      }
    }
  }

  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }} onBack={back[step]}>
      <div key={step} className="animate-step">
        {renderStep(step)}
      </div>
    </AuthLayout>
  );
}

function missingRequirement(step: SignInStep, draft: SignInDraft, signedIn: boolean): SignInStep | null {
  switch (step) {
    case 'otp':
      return draft.otpSession && draft.e164 ? null : 'phone';
    case 'signed-in':
    case 'devices':
      return signedIn ? null : 'phone';
    default:
      return null;
  }
}

import { Navigate, useNavigate } from 'react-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy } from '@/data/authCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { formatPhoneForDisplay } from '@/lib/phone';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { authApi } from '@/services/authApi';
import { useSession } from '@/session/SessionProvider';
import type { OtpChannel, SignUpFormData, SignUpStep } from '@/types/auth';
import { OtpStep } from '../shared/OtpStep';
import { prepareRecovery } from '../recovery/startRecovery';
import { useFlowStep } from '../useFlowStep';
import { AboutStep } from './AboutStep';
import { BusinessStep } from './BusinessStep';
import { PhoneStep } from './PhoneStep';
import { ReadyStep } from './ReadyStep';
import { WelcomeStep } from './WelcomeStep';

/** Address of each step: /signup/welcome, /signup/phone, … */
const SLUGS: Record<SignUpStep, string> = {
  welcome: 'welcome',
  phone: 'phone',
  otp: 'code',
  about: 'about',
  business: 'business',
  ready: 'ready',
};

/** Position of each step in the 5-dash progress bar. "ready" shows every dash filled. */
const PROGRESS_INDEX: Record<SignUpStep, number> = {
  welcome: 0,
  phone: 1,
  otp: 2,
  about: 3,
  business: 4,
  ready: 4,
};

/**
 * Where "Back" goes from each step. Welcome and Ready have no back link in the design.
 * From "about" it returns to the phone step, because the code has already been used.
 */
const BACK_TO: Partial<Record<SignUpStep, SignUpStep>> = {
  phone: 'welcome',
  otp: 'phone',
  about: 'phone',
  business: 'about',
};

const DRAFT_KEY = 'glyfa.signup';

interface SignUpDraft {
  form: SignUpFormData;
  /** What the user typed, so the phone field shows it unchanged if they go back. */
  phoneInput: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  /** Proof the phone was confirmed; used once to create the account. */
  verificationToken: string | null;
}

const EMPTY_DRAFT: SignUpDraft = {
  form: { phone: '', fullName: '', displayName: '', businessName: '', trade: '', location: '' },
  phoneInput: '',
  otpSession: null,
  verificationToken: null,
};

export function SignUpFlow() {
  const navigate = useNavigate();
  const { session, startSession } = useSession();
  const { step, goTo, pathFor } = useFlowStep('/signup', SLUGS);
  const [draft, setDraft, clearDraft] = usePersistentState<SignUpDraft>(DRAFT_KEY, EMPTY_DRAFT);
  const { form } = draft;

  const update = (patch: Partial<SignUpDraft>) => setDraft((previous) => ({ ...previous, ...patch }));
  const updateForm = (patch: Partial<SignUpFormData>) =>
    setDraft((previous) => ({ ...previous, form: { ...previous.form, ...patch } }));

  if (step === null) return <NotFoundPage />;

  // Already signed in: no need to sign up again.
  if (session && (step === 'welcome' || step === 'phone')) return <Navigate to="/app" replace />;

  // A step can't be shown without what earlier steps collected (e.g. after a refresh
  // in a new tab, or a typed-in address). Send the user to the furthest step they can use.
  const fallback = missingRequirement(step, draft, Boolean(session));
  if (fallback) return <Navigate to={pathFor(fallback)} replace />;

  const backTarget = BACK_TO[step];

  function renderStep(current: SignUpStep) {
    switch (current) {
      case 'welcome':
        return <WelcomeStep onCreateAccount={() => goTo('phone')} onSignIn={() => navigate('/signin')} />;

      case 'phone':
        return (
          <PhoneStep
            initialValue={draft.phoneInput}
            onSignInInstead={() => navigate('/signin')}
            onCodeSent={({ phoneInput, e164, result }) => {
              setDraft((previous) => ({
                ...previous,
                phoneInput,
                form: { ...previous.form, phone: e164 },
                otpSession: { channel: result.channel, resendAt: result.resendAvailableAt },
                verificationToken: null,
              }));
              goTo('otp');
            }}
          />
        );

      case 'otp': {
        const otpSession = draft.otpSession;
        if (!otpSession) return null;
        const startRecovery = (startAt: 'cant-get-code' | 'overview') =>
          navigate(prepareRecovery({ phone: form.phone, startAt, returnTo: pathFor('otp') }));
        return (
          <OtpStep
            key={otpSession.resendAt}
            e164={form.phone}
            phoneDisplay={formatPhoneForDisplay(form.phone)}
            initialChannel={otpSession.channel}
            initialResendAt={otpSession.resendAt}
            onResend={() => authApi.sendSignUpOtp(form.phone)}
            onVerified={(verificationToken) => {
              update({ verificationToken, otpSession: null });
              // Replace: the code is used up, so Back from "about" shouldn't land on it.
              goTo('about', { replace: true });
            }}
            onChangeNumber={() => goTo('phone')}
            onCantGetCode={() => startRecovery('cant-get-code')}
            onLostNumber={() => startRecovery('overview')}
          />
        );
      }

      case 'about':
        return (
          <AboutStep
            initialFullName={form.fullName}
            initialDisplayName={form.displayName}
            onContinue={(values) => {
              updateForm(values);
              goTo('business');
            }}
          />
        );

      case 'business':
        return (
          <BusinessStep
            initialValues={{ businessName: form.businessName, trade: form.trade, location: form.location }}
            onSubmit={async (values) => {
              const completed = { ...form, ...values };
              const newSession = await authApi.createAccount(completed, draft.verificationToken ?? '');
              update({ form: completed, verificationToken: null });
              startSession(newSession);
              goTo('ready', { replace: true });
            }}
          />
        );

      case 'ready':
        return (
          <ReadyStep
            displayName={session?.user.displayName || form.displayName}
            onFinish={() => {
              clearDraft();
              navigate('/app', { replace: true });
            }}
          />
        );

      default: {
        // Errors at compile time if a new step is added to SignUpStep but not handled here.
        const unhandled: never = current;
        return unhandled;
      }
    }
  }

  return (
    <AuthLayout
      hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }}
      onBack={backTarget ? () => goTo(backTarget) : undefined}
      progress={{ current: PROGRESS_INDEX[step], total: 5 }}
    >
      <div key={step} className="animate-step">
        {renderStep(step)}
      </div>
    </AuthLayout>
  );
}

/**
 * The step to send the user to if `step` can't be shown, or null if it can.
 * Steps already completed send the user forward (a used code, an account already
 * created); steps missing earlier answers send them back.
 */
function missingRequirement(step: SignUpStep, draft: SignUpDraft, signedIn: boolean): SignUpStep | null {
  switch (step) {
    case 'otp':
      if (draft.verificationToken) return 'about';
      return draft.otpSession && draft.form.phone ? null : 'phone';
    case 'about':
      if (signedIn) return 'ready';
      return draft.verificationToken ? null : 'phone';
    case 'business':
      if (signedIn) return 'ready';
      if (!draft.verificationToken) return 'phone';
      return draft.form.fullName && draft.form.displayName ? null : 'about';
    case 'ready':
      return signedIn ? null : 'welcome';
    default:
      return null;
  }
}

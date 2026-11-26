import { useState } from 'react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy } from '@/data/authCopy';
import { formatPhoneForDisplay } from '@/lib/phone';
import { createAccount, sendSignUpOtp } from '@/services/authApi';
import type { OtpChannel, RecoveryEntry, SignUpFormData, SignUpStep } from '@/types/auth';
import { AboutStep } from './AboutStep';
import { BusinessStep } from './BusinessStep';
import { PhoneStep } from './PhoneStep';
import { ReadyStep } from './ReadyStep';
import { WelcomeStep } from './WelcomeStep';
import { OtpStep } from '../shared/OtpStep';

const EMPTY_FORM: SignUpFormData = {
  phone: '',
  fullName: '',
  displayName: '',
  businessName: '',
  trade: '',
  location: '',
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

interface SignUpFlowProps {
  onSwitchToSignIn: () => void;
  /** "Can't get the code?" / "I lost access to this number" → recovery flow. */
  onStartRecovery: (entry: RecoveryEntry) => void;
  /** "Go to my business" on the final screen. */
  onComplete: () => void;
}

export function SignUpFlow({ onSwitchToSignIn, onStartRecovery, onComplete }: SignUpFlowProps) {
  const [step, setStep] = useState<SignUpStep>('welcome');
  const [form, setForm] = useState<SignUpFormData>(EMPTY_FORM);
  // What the user typed, so the phone field shows it unchanged if they go back.
  const [phoneInput, setPhoneInput] = useState('');
  const [otpSession, setOtpSession] = useState<{ channel: OtpChannel; resendAt: number } | null>(null);

  const updateForm = (patch: Partial<SignUpFormData>) =>
    setForm((previous) => ({ ...previous, ...patch }));

  const backTarget = BACK_TO[step];

  function renderStep() {
    switch (step) {
      case 'welcome':
        return (
          <WelcomeStep onCreateAccount={() => setStep('phone')} onSignIn={onSwitchToSignIn} />
        );

      case 'phone':
        return (
          <PhoneStep
            initialValue={phoneInput}
            onSignInInstead={onSwitchToSignIn}
            onCodeSent={({ phoneInput: typed, e164, result }) => {
              setPhoneInput(typed);
              updateForm({ phone: e164 });
              setOtpSession({ channel: result.channel, resendAt: result.resendAvailableAt });
              setStep('otp');
            }}
          />
        );

      case 'otp':
        if (!otpSession) return null;
        return (
          <OtpStep
            // Remount with fresh state whenever a new code is requested from the phone step.
            key={otpSession.resendAt}
            e164={form.phone}
            phoneDisplay={formatPhoneForDisplay(form.phone)}
            initialChannel={otpSession.channel}
            initialResendAt={otpSession.resendAt}
            onResend={() => sendSignUpOtp(form.phone)}
            onVerified={() => setStep('about')}
            onChangeNumber={() => setStep('phone')}
            onCantGetCode={() => onStartRecovery({ phone: form.phone, startAt: 'cant-get-code' })}
            onLostNumber={() => onStartRecovery({ phone: form.phone, startAt: 'overview' })}
          />
        );

      case 'about':
        return (
          <AboutStep
            initialFullName={form.fullName}
            initialDisplayName={form.displayName}
            onContinue={(values) => {
              updateForm(values);
              setStep('business');
            }}
          />
        );

      case 'business':
        return (
          <BusinessStep
            initialValues={{
              businessName: form.businessName,
              trade: form.trade,
              location: form.location,
            }}
            onSubmit={async (values) => {
              const completed = { ...form, ...values };
              await createAccount(completed);
              setForm(completed);
              setStep('ready');
            }}
          />
        );

      case 'ready':
        return <ReadyStep displayName={form.displayName} onFinish={onComplete} />;

      default: {
        // Errors at compile time if a new step is added to SignUpStep but not handled here.
        const unhandled: never = step;
        return unhandled;
      }
    }
  }

  return (
    <AuthLayout
      hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }}
      onBack={backTarget ? () => setStep(backTarget) : undefined}
      progress={{ current: PROGRESS_INDEX[step], total: 5 }}
    >
      <div key={step} className="animate-step">
        {renderStep()}
      </div>
    </AuthLayout>
  );
}

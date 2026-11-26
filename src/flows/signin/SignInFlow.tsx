import { useState } from 'react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, signInCopy } from '@/data/authCopy';
import { formatPhoneForDisplay } from '@/lib/phone';
import { getSignInSummary, sendSignInOtp, type SignInSummary } from '@/services/authApi';
import type { OtpChannel, RecoveryEntry, SignInStep } from '@/types/auth';
import { OtpStep } from '../shared/OtpStep';
import { DevicesStep } from './DevicesStep';
import { SignedInStep } from './SignedInStep';
import { SignInPhoneStep } from './SignInPhoneStep';

interface SignInFlowProps {
  /** "‹ Back" on the first screen, e.g. to the welcome screen. */
  onBack: () => void;
  onCreateAccount: () => void;
  /** "Can't get the code?", "I lost access" and "I changed my phone number" → recovery. */
  onStartRecovery: (entry: RecoveryEntry) => void;
  /** "Open my business". */
  onComplete: () => void;
}

export function SignInFlow({ onBack, onCreateAccount, onStartRecovery, onComplete }: SignInFlowProps) {
  const [step, setStep] = useState<SignInStep>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [e164, setE164] = useState('');
  const [otpSession, setOtpSession] = useState<{ channel: OtpChannel; resendAt: number } | null>(null);
  const [summary, setSummary] = useState<SignInSummary | null>(null);

  async function handleVerified() {
    try {
      setSummary(await getSignInSummary());
    } catch {
      // Still let them in; the screen just shows less detail.
      setSummary({ displayName: '', previousSignIn: null });
    }
    setStep('signed-in');
  }

  // The design has no progress bar in sign in, only "‹ Back".
  const back: Record<SignInStep, (() => void) | undefined> = {
    phone: onBack,
    otp: () => setStep('phone'),
    'signed-in': undefined,
    devices: () => setStep('signed-in'),
  };

  function renderStep() {
    switch (step) {
      case 'phone':
        return (
          <SignInPhoneStep
            initialValue={phoneInput}
            onCreateAccount={onCreateAccount}
            onChangedNumber={(phone) => onStartRecovery({ phone, startAt: 'overview' })}
            onCodeSent={({ phoneInput: typed, e164: phone, result }) => {
              setPhoneInput(typed);
              setE164(phone);
              setOtpSession({ channel: result.channel, resendAt: result.resendAvailableAt });
              setStep('otp');
            }}
          />
        );

      case 'otp':
        if (!otpSession) return null;
        return (
          <OtpStep
            key={otpSession.resendAt}
            e164={e164}
            phoneDisplay={formatPhoneForDisplay(e164)}
            initialChannel={otpSession.channel}
            initialResendAt={otpSession.resendAt}
            submitLabel={signInCopy.otpSubmit}
            onResend={() => sendSignInOtp(e164)}
            onVerified={() => void handleVerified()}
            onChangeNumber={() => setStep('phone')}
            onCantGetCode={() => onStartRecovery({ phone: e164, startAt: 'cant-get-code' })}
            onLostNumber={() => onStartRecovery({ phone: e164, startAt: 'overview' })}
          />
        );

      case 'signed-in':
        if (!summary) return null;
        return (
          <SignedInStep
            summary={summary}
            onOpenBusiness={onComplete}
            onSeeDevices={() => setStep('devices')}
          />
        );

      case 'devices':
        return <DevicesStep />;

      default: {
        const unhandled: never = step;
        return unhandled;
      }
    }
  }

  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }} onBack={back[step]}>
      <div key={step} className="animate-step">
        {renderStep()}
      </div>
    </AuthLayout>
  );
}

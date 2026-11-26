import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatPhoneForDisplay } from '@/lib/phone';
import type { OtpChannel, SignUpFormData, SignUpStep } from '@/types/auth';
import { PhoneStep } from './PhoneStep';
import { WelcomeStep } from './WelcomeStep';

const STEP_ORDER: readonly SignUpStep[] = [
  'welcome',
  'phone',
  'otp',
  'about',
  'business',
  'ready',
];

const EMPTY_FORM: SignUpFormData = {
  phone: '',
  fullName: '',
  displayName: '',
  businessName: '',
  trade: '',
  location: '',
};

interface SignUpFlowProps {
  /** Lets the welcome screen link to sign-in. Wired up in App.tsx. */
  onSwitchToSignIn?: () => void;
}

export function SignUpFlow({ onSwitchToSignIn }: SignUpFlowProps) {
  const [step, setStep] = useState<SignUpStep>('welcome');
  const [form, setForm] = useState<SignUpFormData>(EMPTY_FORM);
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('whatsapp');

  const updateForm = (patch: Partial<SignUpFormData>) =>
    setForm((previous) => ({ ...previous, ...patch }));

  const goBack = () => {
    const previousStep = STEP_ORDER[STEP_ORDER.indexOf(step) - 1];
    if (previousStep) setStep(previousStep);
  };

  function renderStep() {
    switch (step) {
      case 'welcome':
        return <WelcomeStep onStart={() => setStep('phone')} onSignIn={onSwitchToSignIn} />;

      case 'phone':
        return (
          <PhoneStep
            initialPhone={form.phone}
            onBack={goBack}
            onCodeSent={(phone, channel) => {
              updateForm({ phone });
              setOtpChannel(channel);
              setStep('otp');
            }}
          />
        );

      // Placeholders until each step is built.
      case 'otp':
        return (
          <StepPlaceholder
            title="Enter your code"
            note={`Code sent to ${formatPhoneForDisplay(form.phone)} by ${
              otpChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'
            }.`}
            onBack={goBack}
          />
        );
      case 'about':
        return <StepPlaceholder title="About you" onBack={goBack} />;
      case 'business':
        return <StepPlaceholder title="Your business" onBack={goBack} />;
      case 'ready':
        return <StepPlaceholder title="You're all set" onBack={goBack} />;

      default: {
        // If a new step is added to SignUpStep and not handled above, this line errors.
        const unhandled: never = step;
        return unhandled;
      }
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f9fafb] px-4 py-10">
      <div className="w-full max-w-[440px] rounded-[16px] border-2 border-[#0b0f19] bg-white p-8 shadow-[0_6px_0_#0b0f19]">
        {renderStep()}
      </div>
    </main>
  );
}

interface StepPlaceholderProps {
  title: string;
  note?: string;
  onBack: () => void;
}

function StepPlaceholder({ title, note, onBack }: StepPlaceholderProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-head text-[26px] font-bold leading-tight text-[#0b0f19]">{title}</h1>
        {note && (
          <p className="font-body mt-2 text-[15px] leading-[1.5] text-[#5b6475]">{note}</p>
        )}
        <p className="font-body mt-2 text-[13px] text-[#98a2b3]">This step isn't built yet.</p>
      </div>
      <Button variant="outline" fullWidth onClick={onBack}>
        Back
      </Button>
    </div>
  );
}
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { FloatingInput } from '@/components/ui/FloatingInput';
import { toE164NG } from '@/lib/phone';
import { AuthApiError, sendOtp } from '@/services/authApi';
import type { OtpChannel } from '@/types/auth';

interface PhoneStepProps {
  /** Pre-fills the field when the user comes back to this step. */
  initialPhone: string;
  onBack: () => void;
  onCodeSent: (phone: string, channel: OtpChannel) => void;
}

// TODO: move the text into data/copy.ts
export function PhoneStep({ initialPhone, onBack, onCodeSent }: PhoneStepProps) {
  const [phoneInput, setPhoneInput] = useState(initialPhone);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;

    const phone = toE164NG(phoneInput);
    if (!phone) {
      setFieldError('Enter a valid Nigerian mobile number, e.g. 0803 123 4567');
      return;
    }

    setFieldError(null);
    setSendError(null);
    setIsSending(true);

    try {
      const { channel } = await sendOtp(phone);
      onCodeSent(phone, channel);
    } catch (error) {
      setSendError(
        error instanceof AuthApiError && error.code === 'send-failed'
          ? "We couldn't send a code by WhatsApp or SMS. Check the number and try again."
          : 'Something went wrong. Check your connection and try again.',
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="flex flex-col gap-6"
    >
      <div>
        <h1 className="font-head text-[26px] font-bold leading-tight text-[#0b0f19]">
          What's your phone number?
        </h1>
        <p className="font-body mt-2 text-[15px] leading-[1.5] text-[#5b6475]">
          We'll send you a code on WhatsApp. If that doesn't work, we'll send it by SMS.
        </p>
      </div>

      <FloatingInput
        label="Phone number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        autoFocus
        value={phoneInput}
        onChange={(event) => {
          setPhoneInput(event.target.value);
          if (fieldError) setFieldError(null);
        }}
        disabled={isSending}
        hasError={fieldError !== null}
        helperText={fieldError ?? 'Nigerian mobile numbers only'}
      />

      {sendError && (
        <Callout tone="error" live>
          {sendError}
        </Callout>
      )}

      <div className="flex flex-col gap-3">
        <Button type="submit" fullWidth loading={isSending}>
          Send code
        </Button>
        <Button variant="outline" fullWidth onClick={onBack} disabled={isSending}>
          Back
        </Button>
      </div>
    </form>
  );
}
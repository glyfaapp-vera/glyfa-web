import { useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ActionRow, ListRow, Pill } from '@/components/ui/ListRow';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { commonCopy, recoveryCopy, signUpCopy, toastCopy } from '@/data/authCopy';
import { checkNigerianPhone, maskPhone } from '@/lib/phone';
import { authApi } from '@/services/authApi';
import type { OtpChannel } from '@/types/auth';

// ---------------------------------------------------------------------------
// M-03.1 Can't get the code?
// ---------------------------------------------------------------------------

interface CantGetCodeStepProps {
  phone: string;
  /** A new code was sent; go back to the code screen. */
  onCodeResent: (channel: OtpChannel) => void;
  onLostNumber: () => void;
}

export function CantGetCodeStep({ phone, onCodeResent, onLostNumber }: CantGetCodeStepProps) {
  const copy = recoveryCopy.cantGetCode;
  const toast = useToast();
  const [sending, setSending] = useState<OtpChannel | null>(null);
  const [failed, setFailed] = useState(false);

  async function resend(channel: OtpChannel) {
    setSending(channel);
    setFailed(false);
    try {
      const result = await authApi.resendOtpByChannel(phone, channel);
      toast(toastCopy.codeResent(result.channel));
      onCodeResent(channel);
    } catch {
      setFailed(true);
      setSending(null);
    }
  }

  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="flex flex-col gap-2.5">
        <ActionRow
          title={copy.whatsApp.title}
          description={copy.whatsApp.description}
          disabled={sending !== null}
          trailing={sending === 'whatsapp' ? <Pill>…</Pill> : undefined}
          onClick={() => void resend('whatsapp')}
        />
        <ActionRow
          title={copy.sms.title}
          description={copy.sms.description}
          disabled={sending !== null}
          trailing={sending === 'sms' ? <Pill>…</Pill> : undefined}
          onClick={() => void resend('sms')}
        />
        <ActionRow
          title={copy.lost.title}
          description={copy.lost.description}
          disabled={sending !== null}
          trailing={<Pill>{copy.lost.pill}</Pill>}
          onClick={onLostNumber}
        />
      </div>

      {failed && (
        <Callout tone="error" live className="mt-5">
          {commonCopy.network}
        </Callout>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// M-03.2 Lost your number?
// ---------------------------------------------------------------------------

export function OverviewStep({ onStart, onGoBack }: { onStart: () => void; onGoBack: () => void }) {
  const copy = recoveryCopy.overview;
  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="flex flex-col gap-2.5">
        <Callout tone="notice" title={copy.safe.title}>
          {copy.safe.body}
        </Callout>
        {copy.steps.map((step) => (
          <ListRow key={step.title} title={step.title} description={step.description} />
        ))}
      </div>

      <Button fullWidth className="mt-6" onClick={onStart}>
        {copy.start}
      </Button>
      <TextLink className="mt-6" onClick={onGoBack}>
        {copy.goBack}
      </TextLink>
    </div>
  );
}

// ---------------------------------------------------------------------------
// M-03.3 Your new number
// ---------------------------------------------------------------------------

interface NewNumberStepProps {
  oldPhone: string;
  initialValue: string;
  onContinue: (input: { phoneInput: string; e164: string }) => void;
}

export function NewNumberStep({ oldPhone, initialValue, onContinue }: NewNumberStepProps) {
  const copy = recoveryCopy.newNumber;
  const formatErrors = signUpCopy.phone.errors;
  const [phoneInput, setPhoneInput] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const check = checkNigerianPhone(phoneInput);
    if (!check.ok) {
      setError(check.reason === 'too-short' ? formatErrors.tooShort : formatErrors.invalid);
      return;
    }
    if (check.e164 === oldPhone) {
      setError(copy.sameAsOld);
      return;
    }
    onContinue({ phoneInput, e164: check.e164 });
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="flex flex-col gap-5">
        <TextField label={copy.oldLabel} value={maskPhone(oldPhone)} disabled readOnly helperText={copy.oldHelper} />
        <TextField
          label={copy.newLabel}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          autoFocus
          placeholder={copy.placeholder}
          value={phoneInput}
          onChange={(event) => {
            setPhoneInput(event.target.value);
            setError(null);
          }}
          hasError={error !== null}
          helperText={error ?? undefined}
        />
      </div>

      <Button type="submit" fullWidth className="mt-6" disabled={error !== null}>
        {copy.submit}
      </Button>
    </form>
  );
}

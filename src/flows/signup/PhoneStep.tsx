import { useState, type FormEvent } from 'react';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { signUpCopy } from '@/data/authCopy';
import { checkNigerianPhone } from '@/lib/phone';
import { authApi, AuthApiError, WHATSAPP_CODES, type SendOtpResult } from '@/services/authApi';
import { requestErrorMessage } from '@/lib/requestErrorMessage';

const copy = signUpCopy.phone;

interface PhoneStepProps {
  /** Pre-fills the field when the user comes back to this step. */
  initialValue: string;
  onCodeSent: (input: { phoneInput: string; e164: string; result: SendOtpResult }) => void;
  onSignInInstead: () => void;
}

export function PhoneStep({ initialValue, onCodeSent, onSignInInstead }: PhoneStepProps) {
  const [phoneInput, setPhoneInput] = useState(initialValue);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;

    const check = checkNigerianPhone(phoneInput);
    if (!check.ok) {
      setFieldError(check.reason === 'too-short' ? copy.errors.tooShort : copy.errors.invalid);
      return;
    }

    setSendError(null);
    setIsSending(true);
    try {
      const result = await authApi.sendSignUpOtp(check.e164);
      onCodeSent({ phoneInput, e164: check.e164, result });
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'already-registered') {
        setIsRegistered(true);
      } else if (error instanceof AuthApiError && error.code === 'send-failed') {
        setSendError(WHATSAPP_CODES ? copy.errors.sendFailed : copy.errors.sendFailedTextOnly);
      } else {
        setSendError(requestErrorMessage(error));
      }
    } finally {
      setIsSending(false);
    }
  }

  function handleDifferentNumber() {
    setIsRegistered(false);
    setPhoneInput('');
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      <AuthHeading title={copy.title} description={copy.description} />

      <TextField
        label={copy.label}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        autoFocus
        placeholder={copy.placeholder}
        value={phoneInput}
        onChange={(event) => {
          setPhoneInput(event.target.value);
          setFieldError(null);
          setIsRegistered(false);
        }}
        readOnly={isRegistered}
        hasError={fieldError !== null}
        helperText={fieldError ?? undefined}
      />

      {sendError && (
        <Callout tone="error" live className="mt-5">
          {sendError}
        </Callout>
      )}

      {isRegistered ? (
        <>
          <Callout tone="notice" title={copy.alreadyRegistered.title} live className="mt-5">
            {copy.alreadyRegistered.body}
          </Callout>
          <div className="mt-6 flex flex-col gap-3">
            <Button fullWidth onClick={onSignInInstead}>
              {copy.alreadyRegistered.signIn}
            </Button>
            <Button variant="outline" fullWidth onClick={handleDifferentNumber}>
              {copy.alreadyRegistered.differentNumber}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Button
            type="submit"
            fullWidth
            loading={isSending}
            disabled={fieldError !== null}
            className="mt-6"
          >
            {copy.submit}
          </Button>
          {!fieldError && <AuthFootnote>{WHATSAPP_CODES ? copy.footnote : copy.footnoteTextOnly}</AuthFootnote>}
        </>
      )}
    </form>
  );
}

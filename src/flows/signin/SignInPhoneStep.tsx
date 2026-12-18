import { useState, type FormEvent, type ReactNode } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { signInCopy, signUpCopy } from '@/data/authCopy';
import { checkNigerianPhone } from '@/lib/phone';
import { authApi, AuthApiError, WHATSAPP_CODES, type SendOtpResult } from '@/services/authApi';
import { requestErrorMessage } from '@/lib/requestErrorMessage';

const copy = signInCopy.phone;
// same number-format errors as sign up
const formatErrors = signUpCopy.phone.errors;

interface SignInPhoneStepProps {
  initialValue: string;
  onCodeSent: (input: { phoneInput: string; e164: string; result: SendOtpResult }) => void;
  onCreateAccount: () => void;
  onChangedNumber: (e164: string) => void;
  /** Apple and Google, under Send code (M-58.1) */
  social?: ReactNode;
}

export function SignInPhoneStep({
  initialValue,
  onCodeSent,
  onCreateAccount,
  onChangedNumber,
  social,
}: SignInPhoneStepProps) {
  const [phoneInput, setPhoneInput] = useState(initialValue);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [lastChecked, setLastChecked] = useState('');
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;

    const check = checkNigerianPhone(phoneInput);
    if (!check.ok) {
      setFieldError(check.reason === 'too-short' ? formatErrors.tooShort : formatErrors.invalid);
      return;
    }

    setLastChecked(check.e164);
    setSendError(null);
    setIsSending(true);
    try {
      const result = await authApi.sendSignInOtp(check.e164);
      onCodeSent({ phoneInput, e164: check.e164, result });
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'not-found') {
        setNotFound(true);
      } else if (error instanceof AuthApiError && error.code === 'send-failed') {
        setSendError(WHATSAPP_CODES ? formatErrors.sendFailed : formatErrors.sendFailedTextOnly);
      } else {
        setSendError(requestErrorMessage(error));
      }
    } finally {
      setIsSending(false);
    }
  }

  function handleTryAnother() {
    setNotFound(false);
    setPhoneInput('');
  }

  const errorText = fieldError ?? (notFound ? copy.notFound.fieldError : null);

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
          setNotFound(false);
        }}
        hasError={errorText !== null}
        helperText={errorText ?? (WHATSAPP_CODES ? copy.helper : copy.helperTextOnly)}
      />

      {sendError && (
        <Callout tone="error" live className="mt-5">
          {sendError}
        </Callout>
      )}

      {notFound ? (
        <>
          <Callout tone="notice" title={copy.notFound.title} live className="mt-5">
            {copy.notFound.body}
          </Callout>
          <div className="mt-6 flex flex-col gap-3">
            <Button fullWidth onClick={onCreateAccount}>
              {copy.notFound.createAccount}
            </Button>
            <Button variant="outline" fullWidth onClick={handleTryAnother}>
              {copy.notFound.tryAnother}
            </Button>
          </div>
          <TextLink className="mt-6" onClick={() => onChangedNumber(lastChecked)}>
            {copy.notFound.changedNumber}
          </TextLink>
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
          {social}
          <TextLink className="mt-6" onClick={onCreateAccount}>
            {copy.createAccount}
          </TextLink>
        </>
      )}
    </form>
  );
}

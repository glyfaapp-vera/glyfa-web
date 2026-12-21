// M-59.2 "Confirm it's you" and its fresh-code step, shared by every change that needs a
// step-up check (payout account, sign-in methods). they sit inside an AuthLayout

import { useEffect, useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { FaceIdGlyph, type FaceIdStatus } from '@/components/ui/FaceIdGlyph';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { stepUpCopy } from '@/data/stepUpCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { OTP_LENGTH } from '@/services/authTypes';
import { PasskeyNoMatchError } from '@/services/securityTypes';
import { isPasskeyOnHere } from '@/session/lockStore';
import { Padlock } from './OwnerOnlyNotice';
import { StepActions, stepRootClass } from './StepActions';

// how long the result shows before moving on
const RESULT_PAUSE_MS = 750;
const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function StepUpConfirm<T>({
  description = stepUpCopy.confirm.description,
  passkey,
  failed = false,
  onPassed,
  onFailed,
  onCode,
  onCancel,
  onRecover,
}: {
  /** what the check is for */
  description?: string;
  /** Face ID or fingerprint; leave out where the backend takes a code only */
  passkey?: () => Promise<T>;
  failed?: boolean;
  onPassed: (pass: T) => void;
  onFailed: () => void;
  onCode: () => void;
  onCancel: () => void;
  onRecover?: () => void;
}) {
  const [glyph, setGlyph] = useState<FaceIdStatus>('idle');
  const [checking, setChecking] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const passkeyOn = Boolean(passkey) && isPasskeyOnHere();

  async function tryPasskey() {
    if (!passkey) return;
    setChecking(true);
    setRetrying(true);
    setGlyph('scanning');
    try {
      const pass = await passkey();
      setGlyph('success');
      await pause(RESULT_PAUSE_MS);
      onPassed(pass);
    } catch (error) {
      setGlyph('error');
      await pause(RESULT_PAUSE_MS);
      if (error instanceof PasskeyNoMatchError) onFailed();
      setRetrying(false);
    } finally {
      setChecking(false);
    }
  }

  if (failed) {
    const copy = stepUpCopy.failed;
    return (
      <div className={`${stepRootClass} text-center`}>
        {retrying ? <FaceIdGlyph status={glyph} className="mx-auto mb-5" /> : <Padlock />}
        <AuthHeading title={copy.title} description={copy.description} />
        <Callout tone="error" live title={copy.calloutTitle} className="text-left">
          {copy.calloutBody}
        </Callout>
        <StepActions>
          <Button fullWidth loading={checking} onClick={() => (passkeyOn ? void tryPasskey() : onCode())}>
            {copy.retry}
          </Button>
          {onRecover && (
            <Button variant="outline" fullWidth disabled={checking} onClick={onRecover}>
              {copy.recover}
            </Button>
          )}
        </StepActions>
      </div>
    );
  }

  const copy = stepUpCopy.confirm;
  return (
    <div className={`${stepRootClass} text-center`}>
      <FaceIdGlyph status={glyph} className="mx-auto mb-5" />
      <AuthHeading title={copy.title} description={description} />
      <Callout tone="info" title={copy.evenTitle} className="text-left">
        {copy.evenBody}
      </Callout>
      <StepActions>
        {passkeyOn && (
          <Button fullWidth loading={checking} onClick={() => void tryPasskey()}>
            {copy.passkey}
          </Button>
        )}
        <Button variant={passkeyOn ? 'outline' : 'primary'} fullWidth disabled={checking} onClick={onCode}>
          {passkeyOn ? copy.code : copy.codeOnly}
        </Button>
        <TextLink className="mt-1" disabled={checking} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

export type CodeCheck<T> = { passed: T } | { wrong: string };

export function StepUpCode<T>({
  maskedPhone,
  send,
  verify,
  onPassed,
}: {
  maskedPhone: string;
  /** sends a code; called on WhatsApp when the step opens, and by text on resend */
  send: (channel: 'whatsapp' | 'sms') => Promise<unknown>;
  verify: (code: string) => Promise<CodeCheck<T>>;
  /** the button keeps loading until this settles */
  onPassed: (pass: T) => void | Promise<void>;
}) {
  const toast = useToast();
  const copy = stepUpCopy.code;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);

  // send the code when the step opens
  useEffect(() => {
    void send('whatsapp').catch((failure: unknown) => setError(requestErrorMessage(failure)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking || code.length !== OTP_LENGTH) return;
    setChecking(true);
    setError(null);
    try {
      const result = await verify(code);
      if ('passed' in result) {
        await onPassed(result.passed);
        return;
      }
      setError(result.wrong);
    } catch (failure) {
      setError(requestErrorMessage(failure));
    }
    setChecking(false);
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <TextField
        label={copy.label}
        isCodeInput
        autoFocus
        autoComplete="one-time-code"
        maxLength={OTP_LENGTH}
        value={code}
        onChange={(event) => {
          setCode(event.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH));
          setError(null);
        }}
        hasError={Boolean(error)}
        helperText={error ?? (maskedPhone ? copy.sentTo(maskedPhone) : undefined)}
      />
      <StepActions>
        <Button type="submit" fullWidth loading={checking} disabled={code.length !== OTP_LENGTH}>
          {copy.submit}
        </Button>
        <TextLink
          className="mt-1"
          disabled={resending}
          onClick={async () => {
            setResending(true);
            try {
              await send('sms');
              setCode('');
              toast(copy.resent);
            } catch (failure) {
              setError(requestErrorMessage(failure));
            } finally {
              setResending(false);
            }
          }}
        >
          {copy.resend}
        </TextLink>
      </StepActions>
    </form>
  );
}

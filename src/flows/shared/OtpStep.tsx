import { useState, type FormEvent, type ReactNode } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { otpCopy as copy, toastCopy } from '@/data/authCopy';
import { useCountdown } from '@/hooks/useCountdown';
import { formatCountdown } from '@/lib/phone';
import { OTP_LENGTH, WHATSAPP_CODES, type SendOtpResult, type VerifyOtpResult } from '@/services/authApi';
import type { OtpChannel } from '@/types/auth';
import { requestErrorMessage } from '@/lib/requestErrorMessage';

type OtpStatus =
  | { kind: 'idle' }
  | { kind: 'wrong'; attemptsRemaining: number }
  | { kind: 'locked'; lockedUntil: number }
  | { kind: 'expired' };

export interface OtpStepProps<T> {
  phoneDisplay: string;
  initialChannel: OtpChannel;
  initialResendAt: number;
  submitLabel?: string;
  /** sign up and sign in resend through different endpoints */
  onResend: () => Promise<SendOtpResult>;
  verify: (code: string) => Promise<VerifyOtpResult<T>>;
  /** verification token, or the session on sign in */
  onVerified: (value: T) => void | Promise<void>;
  /** omit to hide the change-number link */
  onChangeNumber?: () => void;
  /** omit to hide the recovery links */
  onCantGetCode?: () => void;
  onLostNumber?: () => void;
  /** replaces the WhatsApp/SMS notice */
  idleNotice?: ReactNode;
  /** staff sign-in (M-32) words the same step differently and has no notice */
  text?: OtpStepText;
}

export interface OtpStepText {
  title: string;
  /** given the channel the code went on */
  description: (channel: OtpChannel) => string;
  /** under the field until something goes wrong */
  idleHelper: string;
  wrong: (triesLeft: number) => string;
  resend: string;
  /** after a wrong code */
  resendAfterWrong: string;
}

export function OtpStep<T>({
  phoneDisplay,
  initialChannel,
  initialResendAt,
  submitLabel = copy.submit,
  onResend,
  verify,
  onVerified,
  onChangeNumber,
  onCantGetCode,
  onLostNumber,
  idleNotice,
  text,
}: OtpStepProps<T>) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<OtpStatus>({ kind: 'idle' });
  const [channel, setChannel] = useState<OtpChannel>(initialChannel);
  const [resendAt, setResendAt] = useState<number>(initialResendAt);
  const [isChecking, setIsChecking] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const resendSecondsLeft = useCountdown(resendAt);
  const lockSecondsLeft = useCountdown(status.kind === 'locked' ? status.lockedUntil : null);

  // lock lifts itself when the countdown hits zero
  const isLocked = status.kind === 'locked' && lockSecondsLeft > 0;
  const isExpired = status.kind === 'expired';
  const isWrong = status.kind === 'wrong';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChecking || isLocked || isExpired || code.length !== OTP_LENGTH) return;

    setIsChecking(true);
    setRequestError(null);
    try {
      const result = await verify(code);
      if (result.status === 'verified') {
        // keep loading while the next step is prepared, failures show below
        await onVerified(result.value);
        return;
      }
      setStatus(
        result.status === 'wrong'
          ? { kind: 'wrong', attemptsRemaining: result.attemptsRemaining }
          : result.status === 'locked'
            ? { kind: 'locked', lockedUntil: result.lockedUntil }
            : { kind: 'expired' },
      );
      if (result.status !== 'wrong') setCode('');
    } catch (error) {
      setRequestError(requestErrorMessage(error));
    } finally {
      setIsChecking(false);
    }
  }

  async function handleResend() {
    // expired code can always be resent, otherwise respect the cooldown
    if (isResending || (resendSecondsLeft > 0 && !isExpired)) return;

    setIsResending(true);
    setRequestError(null);
    try {
      const result = await onResend();
      setChannel(result.channel);
      setResendAt(result.resendAvailableAt);
      setStatus({ kind: 'idle' });
      setCode('');
      toast(toastCopy.codeResent(result.channel));
    } catch (error) {
      setRequestError(requestErrorMessage(error));
    } finally {
      setIsResending(false);
    }
  }

  const resendLabel =
    resendSecondsLeft > 0
      ? copy.resendIn(formatCountdown(resendSecondsLeft))
      : text
        ? isWrong
          ? text.resendAfterWrong
          : text.resend
        : copy.resend;
  const lockLabel = copy.locked.tryAgainIn(formatCountdown(lockSecondsLeft));

  let helperText: string | undefined;
  if (status.kind === 'wrong') helperText = (text?.wrong ?? copy.wrong)(status.attemptsRemaining);
  else if (isLocked) helperText = lockLabel;
  else if (!isExpired && text) helperText = text.idleHelper;
  else if (!isExpired && channel === 'sms') helperText = copy.sentSms.helper;

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      <AuthHeading title={text?.title ?? copy.title} description={text ? text.description(channel) : copy.description(phoneDisplay)} />

      {/* no status notice while the wrong-code error shows */}
      {isLocked ? (
        <Callout tone="error" title={copy.locked.title} live className="mb-5">
          {copy.locked.body}
        </Callout>
      ) : isExpired ? (
        <Callout tone="notice" title={copy.expired.title} live className="mb-5">
          {copy.expired.body}
        </Callout>
      ) : isWrong || text ? null : idleNotice ? (
        <div className="mb-5">{idleNotice}</div>
      ) : channel === 'sms' && !WHATSAPP_CODES ? (
        <Callout tone="info" title={copy.sentText.title} live className="mb-5">
          {copy.sentText.body}
        </Callout>
      ) : channel === 'sms' ? (
        <Callout tone="notice" title={copy.sentSms.title} live className="mb-5">
          {copy.sentSms.body}
        </Callout>
      ) : (
        <Callout tone="info" title={copy.sentWhatsApp.title} live className="mb-5">
          {copy.sentWhatsApp.body}
        </Callout>
      )}

      <TextField
        label={copy.label}
        isCodeInput
        autoFocus
        maxLength={OTP_LENGTH}
        placeholder={copy.placeholder}
        value={code}
        disabled={isLocked || isExpired}
        hasError={isWrong}
        helperText={helperText}
        onChange={(event) => {
          setCode(event.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH));
          if (isWrong) setStatus({ kind: 'idle' });
        }}
      />

      {requestError && (
        <Callout tone="error" live className="mt-5">
          {requestError}
        </Callout>
      )}

      <div className="mt-6 flex flex-col gap-6">
        {isLocked ? (
          <>
            <Button fullWidth disabled>
              {lockLabel}
            </Button>
            {onLostNumber && <TextLink onClick={onLostNumber}>{copy.lostNumber}</TextLink>}
          </>
        ) : isExpired ? (
          <>
            <Button fullWidth loading={isResending} onClick={() => void handleResend()}>
              {copy.resend}
            </Button>
            {onChangeNumber && <TextLink onClick={onChangeNumber}>{copy.changeNumber}</TextLink>}
          </>
        ) : (
          <>
            <Button type="submit" fullWidth loading={isChecking} disabled={code.length !== OTP_LENGTH}>
              {submitLabel}
            </Button>
            <TextLink
              disabled={resendSecondsLeft > 0 || isResending}
              onClick={() => void handleResend()}
            >
              {resendLabel}
            </TextLink>
            {onCantGetCode && <TextLink onClick={onCantGetCode}>{copy.cantGetCode}</TextLink>}
          </>
        )}
      </div>
    </form>
  );
}

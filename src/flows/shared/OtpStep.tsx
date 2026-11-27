import { useState, type FormEvent, type ReactNode } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { commonCopy, otpCopy as copy, toastCopy } from '@/data/authCopy';
import { useCountdown } from '@/hooks/useCountdown';
import { formatCountdown } from '@/lib/phone';
import { authApi, OTP_LENGTH, type SendOtpResult } from '@/services/authApi';
import type { OtpChannel } from '@/types/auth';

type OtpStatus =
  | { kind: 'idle' }
  | { kind: 'wrong'; attemptsRemaining: number }
  | { kind: 'locked'; lockedUntil: number }
  | { kind: 'expired' };

export interface OtpStepProps {
  e164: string;
  phoneDisplay: string;
  initialChannel: OtpChannel;
  initialResendAt: number;
  /** Main button label: "Check code" in sign up, "Sign in" in sign in. */
  submitLabel?: string;
  /** Requests a new code for the same number (sign up and sign in use different endpoints). */
  onResend: () => Promise<SendOtpResult>;
  /** Gets the token proving the number was confirmed, for the next API call. */
  onVerified: (verificationToken: string) => void | Promise<void>;
  /** "Change my number" on the expired state. Hidden when not given. */
  onChangeNumber?: () => void;
  /** "Can't get the code?" and "I lost access to this number" lead into recovery. Hidden when not given. */
  onCantGetCode?: () => void;
  onLostNumber?: () => void;
  /**
   * Replaces the usual "Sent on WhatsApp" / "We texted you" notice, e.g. the green
   * "Approved" notice when confirming a new number after recovery.
   */
  idleNotice?: ReactNode;
}

/** "Enter the code" screen with all its states: WhatsApp, SMS, wrong, locked and expired. */
export function OtpStep({
  e164,
  phoneDisplay,
  initialChannel,
  initialResendAt,
  submitLabel = copy.submit,
  onResend,
  onVerified,
  onChangeNumber,
  onCantGetCode,
  onLostNumber,
  idleNotice,
}: OtpStepProps) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<OtpStatus>({ kind: 'idle' });
  const [channel, setChannel] = useState<OtpChannel>(initialChannel);
  const [resendAt, setResendAt] = useState<number>(initialResendAt);
  const [isChecking, setIsChecking] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [requestError, setRequestError] = useState(false);

  const resendSecondsLeft = useCountdown(resendAt);
  const lockSecondsLeft = useCountdown(status.kind === 'locked' ? status.lockedUntil : null);

  // The lock lifts by itself once its countdown reaches zero.
  const isLocked = status.kind === 'locked' && lockSecondsLeft > 0;
  const isExpired = status.kind === 'expired';
  const isWrong = status.kind === 'wrong';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChecking || isLocked || isExpired || code.length !== OTP_LENGTH) return;

    setIsChecking(true);
    setRequestError(false);
    try {
      const result = await authApi.verifyOtp(e164, code);
      if (result.status === 'verified') {
        // Keep the button loading while the next step is prepared; a failure shows below.
        await onVerified(result.verificationToken);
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
    } catch {
      setRequestError(true);
    } finally {
      setIsChecking(false);
    }
  }

  async function handleResend() {
    // An expired code can always be replaced; otherwise respect the cooldown.
    if (isResending || (resendSecondsLeft > 0 && !isExpired)) return;

    setIsResending(true);
    setRequestError(false);
    try {
      const result = await onResend();
      setChannel(result.channel);
      setResendAt(result.resendAvailableAt);
      setStatus({ kind: 'idle' });
      setCode('');
      toast(toastCopy.codeResent(result.channel));
    } catch {
      setRequestError(true);
    } finally {
      setIsResending(false);
    }
  }

  const resendLabel =
    resendSecondsLeft > 0 ? copy.resendIn(formatCountdown(resendSecondsLeft)) : copy.resend;
  const lockLabel = copy.locked.tryAgainIn(formatCountdown(lockSecondsLeft));

  let helperText: string | undefined;
  if (status.kind === 'wrong') helperText = copy.wrong(status.attemptsRemaining);
  else if (isLocked) helperText = lockLabel;
  else if (!isExpired && channel === 'sms') helperText = copy.sentSms.helper;

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      <AuthHeading title={copy.title} description={copy.description(phoneDisplay)} />

      {/* Status notice: none while showing a wrong-code error, as in the design */}
      {isLocked ? (
        <Callout tone="error" title={copy.locked.title} live className="mb-5">
          {copy.locked.body}
        </Callout>
      ) : isExpired ? (
        <Callout tone="notice" title={copy.expired.title} live className="mb-5">
          {copy.expired.body}
        </Callout>
      ) : isWrong ? null : idleNotice ? (
        <div className="mb-5">{idleNotice}</div>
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
          {commonCopy.network}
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

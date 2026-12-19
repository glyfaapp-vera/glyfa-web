import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { googleCopy } from '@/data/googleCopy';
import { GooglePopupBlockedError } from '@/lib/googleSignIn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatTime } from '@/lib/time';
import { AuthApiError, OTP_LENGTH } from '@/services/authTypes';
import type { SecurityCheck } from '@/services/securityTypes';
import { signInMethodsApi, type LinkKind, type SignInMethods } from '@/services/signInMethodsApi';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import lock from '@/assets/icons/solar-lock.svg';

const copy = googleCopy.check;

export interface Change {
  kind: LinkKind;
  change: 'link' | 'unlink';
  check: SecurityCheck;
}

/** words for a failed link or unlink */
export function changeErrorMessage(error: unknown): string {
  if (error instanceof GooglePopupBlockedError) return googleCopy.blocked;
  if (error instanceof AuthApiError && error.code === 'google-taken') return copy.taken;
  return requestErrorMessage(error);
}

// every link and unlink needs a fresh phone code. a link then asks for the account in a pop-up,
// which needs its own press or the browser blocks it. TODO(design): no drawing for this step yet,
// so it follows the Unlink card
export function CheckDialog({
  change,
  name,
  logo,
  phone,
  onDone,
  onClose,
}: {
  change: Change;
  name: string;
  logo: string;
  phone: string;
  onDone: (methods: SignInMethods) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const titleId = useId();
  const [check, setCheck] = useState(change.check);
  const [code, setCode] = useState('');
  const [grant, setGrant] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const dialog = useDialog(true, () => !busy && onClose());

  async function finish(next: string) {
    const methods = change.change === 'unlink' ? await signInMethodsApi.unlink(change.kind, next) : await signInMethodsApi.link(change.kind, next);
    if (methods) onDone(methods);
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || code.length !== OTP_LENGTH) return;
    setBusy(true);
    setError(null);
    try {
      const result = await signInMethodsApi.verifyCheck(check.challengeId, code);
      if (result.status === 'verified') {
        // unlinking needs nothing more; linking waits for a press on the account button
        if (change.change === 'unlink') await finish(result.value);
        else setGrant(result.value);
      } else {
        // a wrong code stays so it can be fixed; a dead one goes
        if (result.status !== 'wrong') setCode('');
        setError(result.status === 'wrong' ? copy.wrong(result.attemptsRemaining) : result.status === 'locked' ? copy.locked(formatTime(new Date(result.lockedUntil).toISOString())) : copy.expired);
      }
    } catch (failure) {
      setError(changeErrorMessage(failure));
    }
    setBusy(false);
  }

  async function pick() {
    if (!grant || busy) return;
    setBusy(true);
    setError(null);
    try {
      await finish(grant);
    } catch (failure) {
      setError(changeErrorMessage(failure));
    }
    setBusy(false);
  }

  async function resend() {
    setResending(true);
    setError(null);
    try {
      setCheck(await signInMethodsApi.startCheck(change.kind, change.change, 'sms'));
      setCode('');
      toast({ title: copy.resent });
    } catch (failure) {
      setError(requestErrorMessage(failure));
    }
    setResending(false);
  }

  return (
    <dialog {...dialog} aria-labelledby={titleId} className="m-auto w-[calc(100%-2.5rem)] max-w-[400px] rounded-[28px] border-0 bg-white p-0 shadow-[0_16px_40px_rgba(5,13,31,0.22)] backdrop:bg-[#0a0d1a]/40 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in">
      {grant ? (
        <div key="pick" className="font-body flex flex-col items-center px-6 pt-8 pb-6 text-center motion-safe:animate-push">
          <img src={logo} alt="" aria-hidden="true" className="h-8 w-8" />
          <h2 id={titleId} className="font-head mt-5 text-[22px] font-semibold text-[#070b19]">
            {copy.pickTitle(name)}
          </h2>
          <p className="mt-2.5 text-[14px] leading-[18px] text-[#666666]">{copy.pickBody(name)}</p>
          {error && (
            <p role="alert" className="mt-4 text-[13px] text-[#bf2626]">
              {error}
            </p>
          )}
          <div className="mt-6 flex w-full gap-3">
            <Button variant="outline" fullWidth disabled={busy} onClick={onClose} className={lightAction}>
              {copy.cancel}
            </Button>
            <Button variant="outline" fullWidth loading={busy} onClick={() => void pick()} className={darkAction}>
              {copy.pick}
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={(event) => void confirm(event)} className="font-body flex flex-col items-center px-6 pt-8 pb-6 text-center">
          <img src={lock} alt="" aria-hidden="true" className="h-7 w-7" />
          <h2 id={titleId} className="font-head mt-5 text-[22px] font-semibold text-[#070b19]">
            {copy.title}
          </h2>
          <p className="mt-2.5 text-[14px] leading-[18px] text-[#666666]">{copy.body(phone, check.channel === 'sms')}</p>
          <div className="mt-5 w-full text-left">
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
              helperText={error ?? undefined}
            />
          </div>
          <TextLink className="mt-3 text-[13px]" disabled={resending || busy} onClick={() => void resend()}>
            {copy.resend}
          </TextLink>
          <div className="mt-6 flex w-full gap-3">
            <Button variant="outline" fullWidth disabled={busy} onClick={onClose} className={lightAction}>
              {copy.cancel}
            </Button>
            <Button type="submit" variant="outline" fullWidth loading={busy} disabled={code.length !== OTP_LENGTH} className={darkAction}>
              {copy.confirm}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}

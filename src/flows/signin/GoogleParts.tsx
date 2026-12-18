import { useId, useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useDialog } from '@/components/ui/useDialog';
import { signUpCopy } from '@/data/authCopy';
import { googleCopy } from '@/data/googleCopy';
import { cn } from '@/lib/cn';
import { checkNigerianPhone } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { authApi, WHATSAPP_CODES, type SendOtpResult } from '@/services/authApi';
import type { GoogleAttempt } from '@/services/socialSignIn';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import notLinkedArt from '@/assets/illustrations/not-linked.svg';
import googleLogo from '@/assets/brands/google-g.svg';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import checkSuccess from '@/assets/icons/solar-check-circle-success.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import phoneIcon from '@/assets/icons/solar-smartphone.svg';

const copy = googleCopy;

/** inline, so the dark button's icon colouring leaves it alone */
export function AppleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

// M-58.1: under Send code, side by side. Apple is mock only
export function SocialButtons({ apple, google, busy, error, onApple, onGoogle }: { apple: boolean; google: boolean; busy: 'apple' | 'google' | null; error: string | null; onApple: () => void; onGoogle: () => void }) {
  if (!apple && !google) return null;
  return (
    <div className="mt-6">
      <p className="font-body flex items-center gap-3 text-[13px] text-[#666666] before:h-px before:flex-1 before:bg-[#e2e4e9] after:h-px after:flex-1 after:bg-[#e2e4e9]">{copy.or}</p>
      <div className="mt-4 flex gap-3">
        {apple && (
          <Button variant="outline" fullWidth aria-label={copy.appleLabel} loading={busy === 'apple'} disabled={busy !== null} onClick={onApple} className={cn(darkAction, 'gap-2.5')}>
            <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#070b19]">
              <AppleMark className="h-3.5 w-3.5" />
            </span>
            {copy.apple}
          </Button>
        )}
        {google && (
          <Button variant="outline" fullWidth aria-label={copy.googleLabel} loading={busy === 'google'} disabled={busy !== null} onClick={onGoogle} className={cn(lightAction, 'gap-2.5 bg-white')}>
            <img src={googleLogo} alt="" aria-hidden="true" className="h-5 w-5" />
            {copy.google}
          </Button>
        )}
      </div>
      {error && (
        <Callout tone="error" live className="mt-4">
          {error}
        </Callout>
      )}
    </div>
  );
}

// M-58.2: who they picked, and what glyfa gets, before signing in. a sheet on phones, centred on desktop
export function ContinueWithGoogle({ attempt, busy, error, onContinue, onAnother, onClose }: { attempt: GoogleAttempt; busy: 'continue' | 'another' | null; error: string | null; onContinue: () => void; onAnother: () => void; onClose: () => void }) {
  const titleId = useId();
  const c = copy.confirm;
  return (
    <dialog
      {...useDialog(true, () => busy === null && onClose())}
      aria-labelledby={titleId}
      className={cn(
        'border-0 bg-white p-0 backdrop:bg-[#0a0d1a]/40 motion-safe:backdrop:animate-backdrop-in',
        'mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[28px] motion-safe:animate-sheet',
        'lg:m-auto lg:w-[440px] lg:rounded-[28px] lg:shadow-[0_16px_40px_rgba(5,13,31,0.22)] motion-safe:lg:animate-dialog-pop',
      )}
    >
      <div className="font-body flex flex-col gap-5 px-6 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:p-7">
        <span aria-hidden="true" className="h-1 w-10 self-center rounded-full bg-[#e2e4e9] lg:hidden" />
        <div className="flex items-center gap-3">
          <img src={googleLogo} alt="" aria-hidden="true" className="h-7 w-7" />
          <h2 id={titleId} className="font-head flex-1 text-[20px] font-semibold text-[#070b19]">
            {c.title}
          </h2>
          <button type="button" aria-label={c.close} onClick={onClose} disabled={busy !== null} className="rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] max-lg:hidden">
            <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
          </button>
        </div>
        <div className={cn('flex items-center gap-3.5 rounded-[18px] p-3 transition-opacity', busy === 'another' && 'opacity-50')}>
          <span aria-hidden="true" className="font-head flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eeff00] text-[16px] font-semibold text-[#070b19]">
            {(attempt.name || attempt.email).charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold text-[#070b19]">{attempt.name}</span>
            <span className="block truncate text-[13px] text-[#666666]">{attempt.email}</span>
          </span>
        </div>
        <div>
          <p className="text-[13px] text-[#666666]">{c.gets}</p>
          <ul className="mt-2.5 flex flex-col gap-2 text-[14px] text-[#070b19]">
            <li className="flex items-center gap-2.5">
              <img src={checkCircle} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
              {c.getsName}
            </li>
            <li className="flex items-center gap-2.5 text-[#666666]">
              <img src={close} alt="" aria-hidden="true" className="h-[18px] w-[18px] opacity-60" />
              {c.never}
            </li>
          </ul>
        </div>
        {error && (
          <Callout tone="error" live>
            {error}
          </Callout>
        )}
        <div className="flex flex-col gap-3 lg:flex-row-reverse">
          <Button variant="outline" fullWidth loading={busy === 'continue'} disabled={busy !== null} onClick={onContinue} className={cn(darkAction, 'gap-2.5')}>
            {c.continue}
            <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
          </Button>
          <div className="flex justify-center lg:hidden">
            <TextLink disabled={busy !== null} onClick={onAnother}>
              {c.another}
            </TextLink>
          </div>
          <Button variant="outline" fullWidth loading={busy === 'another'} disabled={busy !== null} onClick={onAnother} className={cn(lightAction, 'max-lg:hidden')}>
            {c.another}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

// M-58.4
export function GoogleNotLinkedStep({ onPhone, onCreate }: { onPhone: () => void; onCreate: () => void }) {
  const c = copy.notLinked;
  return (
    <div className="font-body">
      <img src={notLinkedArt} alt="" aria-hidden="true" className="mb-6 h-[96px] w-auto motion-safe:animate-dialog-pop" />
      <AuthHeading title={c.title} description={c.body} />
      <div className="mt-6 flex flex-col gap-3">
        <Button variant="outline" fullWidth onClick={onPhone} className={cn(darkAction, 'gap-2.5')}>
          {c.phone}
          <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
        </Button>
        <Button variant="outline" fullWidth onClick={onCreate} className={lightAction}>
          {c.create}
        </Button>
      </div>
    </div>
  );
}

// M-58.3: an account started from Google still needs the number once. mock only
export function GoogleNumberStep({ email, onCodeSent }: { email: string; onCodeSent: (input: { phoneInput: string; e164: string; result: SendOtpResult }) => void }) {
  const c = copy.newNumber;
  const errors = signUpCopy.phone.errors;
  const [phoneInput, setPhoneInput] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const check = checkNigerianPhone(phoneInput);
    if (!check.ok) {
      setFieldError(check.reason === 'too-short' ? errors.tooShort : errors.invalid);
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      onCodeSent({ phoneInput, e164: check.e164, result: await authApi.sendSignUpOtp(check.e164) });
    } catch (error) {
      setSendError(requestErrorMessage(error));
      setSending(false);
    }
  }

  return (
    <form noValidate className="font-body" onSubmit={(event) => void submit(event)}>
      <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#e5f7eb] py-1.5 pr-3.5 pl-2 text-[12px] font-semibold text-[#147a3d]">
        <img src={checkSuccess} alt="" aria-hidden="true" className="h-4 w-4" />
        {c.linked(email)}
      </p>
      <AuthHeading title={c.title} description={c.body} />
      <TextField
        label={signUpCopy.phone.label}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        autoFocus
        placeholder={signUpCopy.phone.placeholder}
        value={phoneInput}
        onChange={(event) => {
          setPhoneInput(event.target.value);
          setFieldError(null);
        }}
        hasError={fieldError !== null}
        helperText={fieldError ?? undefined}
      />
      <p className="mt-3 flex gap-2 text-[13px] leading-4 text-[#666666]">
        <img src={phoneIcon} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
        {WHATSAPP_CODES ? c.note : signUpCopy.phone.footnoteTextOnly}
      </p>
      {sendError && (
        <Callout tone="error" live className="mt-5">
          {sendError}
        </Callout>
      )}
      <Button type="submit" variant="outline" fullWidth loading={sending} className={cn(darkAction, 'mt-6 gap-2.5')}>
        {c.send}
        <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
      </Button>
    </form>
  );
}

import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { useCountdown } from '@/hooks/useCountdown';
import { checkNigerianPhone, formatCountdown, formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import type { CodeChannel } from '@/services/customerBookingTypes';
import { customerVisitApi, type ReturningCheck } from '@/services/customerVisitApi';
import { useBooking } from './bookingDraft';
import { formatPhoneTyping } from './bookingRules';
import { BookingBar, CheckIcon, ContinueIcon, DarkButton, Field, StepHeading } from './BookingParts';
import { CodeBoxes } from './CodeStep';

const returning = copy.returning;
const code = copy.code;
const LENGTH = 6;

// C-14.0 Booked here before? then C-14.0b Enter the code, then C-14.1 Book again (/visit/:token/again)
// with their last visit. on mock data until the backend can find a visit by phone
export function ReturningStep() {
  const { business, draft, update } = useBooking();
  const [check, setCheck] = useState<{ check: ReturningCheck; phone: string } | null>(null);
  if (check) return <ReturningCode check={check.check} phone={check.phone} onCheck={(next) => setCheck({ ...check, check: next })} onBack={() => setCheck(null)} />;
  return <ReturningPhone slug={business.slug} phone={draft.phone} onPhone={(phone) => update({ phone })} onSent={(sent, phone) => setCheck({ check: sent, phone })} />;
}

function ReturningPhone({ slug, phone, onPhone, onSent }: { slug: string; phone: string; onPhone: (phone: string) => void; onSent: (check: ReturningCheck, phone: string) => void }) {
  const { go } = useBooking();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function send() {
    if (sending) return;
    const checked = checkNigerianPhone(phone);
    if (!checked.ok) {
      setError(checked.reason === 'too-short' ? copy.details.errors.phoneShort : copy.details.errors.phoneInvalid);
      return;
    }
    setSending(true);
    try {
      onSent(await customerVisitApi.findReturning(slug, checked.e164), checked.e164);
    } catch (failure) {
      if (failure instanceof AuthApiError && failure.code === 'not-found') setError(returning.notFound);
      else toast({ tone: 'error', title: returning.sendFailed, description: requestErrorMessage(failure) });
      setSending(false);
    }
  }

  const sendButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} loading={sending} onClick={() => void send()}>
      {fullWidth && <CheckIcon />}
      {returning.sendCode}
      {!fullWidth && <ContinueIcon />}
    </DarkButton>
  );

  return (
    <>
      <form
        noValidate
        className="flex min-w-0 flex-1 flex-col gap-5 lg:gap-[22px]"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <StepHeading title={returning.title} line={returning.line} />
        <div className="lg:max-w-[400px]">
          <Field label={copy.details.phone} error={error ?? undefined} prefix={copy.details.country}>
            {(props) => (
              <input
                {...props}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(event) => {
                  onPhone(formatPhoneTyping(event.target.value));
                  setError(null);
                }}
              />
            )}
          </Field>
        </div>
        <div className="hidden lg:block">{sendButton(true)}</div>
        <p className="font-body text-[12px] text-[#666666] lg:max-w-[720px]">{returning.note}</p>
        <button type="submit" className="sr-only" tabIndex={-1}>
          {returning.sendCode}
        </button>
      </form>
      <BookingBar title={returning.newHere} action={sendButton(false)}>
        <button type="button" onClick={() => go('services')} className="font-body mt-0.5 block rounded text-left text-[12px] text-[#666666] hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
          {returning.startNew}
        </button>
      </BookingBar>
    </>
  );
}

function ReturningCode({ check, phone, onCheck, onBack }: { check: ReturningCheck; phone: string; onCheck: (check: ReturningCheck) => void; onBack: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resendLeft = useCountdown(check.resendAt);
  const shown = formatPhoneForDisplay(phone);

  async function verify() {
    if (value.length !== LENGTH || checking) return;
    setChecking(true);
    setError(null);
    try {
      const result = await customerVisitApi.verifyReturning(check, value);
      if (result.status === 'ok') {
        navigate(`/visit/${encodeURIComponent(result.visitToken)}/again`);
        return;
      }
      if (result.status === 'expired') {
        toast({ tone: 'error', title: returning.expired });
        onBack();
        return;
      }
      setError(code.wrong(result.triesLeft));
      setValue('');
      inputRef.current?.focus();
    } catch (failure) {
      setError(failure instanceof AuthApiError && failure.code === 'too-many' ? code.tooMany : requestErrorMessage(failure));
    }
    setChecking(false);
  }

  async function resend(channel: CodeChannel) {
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      onCheck(await customerVisitApi.resendReturning(check, channel));
      setValue('');
      toast({ tone: 'success', title: code.resent(channel) });
    } catch (failure) {
      if (failure instanceof AuthApiError && failure.code === 'conflict') {
        toast({ tone: 'error', title: returning.expired });
        onBack();
      } else setError(requestErrorMessage(failure));
    }
    setSending(false);
  }

  const verifyButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} loading={checking} onClick={() => void verify()}>
      <CheckIcon />
      {code.verify}
    </DarkButton>
  );
  const other: CodeChannel = check.channel === 'sms' ? 'whatsapp' : 'sms';

  return (
    <>
      <form
        noValidate
        className="flex min-w-0 flex-1 flex-col gap-5 lg:max-w-[560px]"
        onSubmit={(event) => {
          event.preventDefault();
          void verify();
        }}
      >
        <StepHeading title={code.title} line={code.sent(shown, check.channel)} />
        <CodeBoxes inputRef={inputRef} value={value} invalid={error !== null} onChange={setValue} />
        {error && (
          <p role="alert" className="font-body -mt-2 text-[13px] text-[#bf2626]">
            {error}
          </p>
        )}
        <div className="font-body flex items-center justify-between gap-3 text-[13px]">
          {resendLeft > 0 ? (
            <p className="font-medium text-[#666666]">{code.resendIn(formatCountdown(resendLeft))}</p>
          ) : (
            <button type="button" disabled={sending} onClick={() => void resend(check.channel)} className="rounded font-semibold text-[#070b19] hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
              {code.resend}
            </button>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => void resend(other)}
            className="rounded font-semibold text-[#070b19] hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none disabled:cursor-not-allowed disabled:text-[#a6abb2] disabled:no-underline"
          >
            {other === 'sms' ? code.bySms : code.byWhatsApp}
          </button>
        </div>
        <div className="hidden lg:block">{verifyButton(true)}</div>
        <button type="submit" className="sr-only" tabIndex={-1}>
          {code.verify}
        </button>
      </form>
      <BookingBar title={returning.sentTo(shown)} action={verifyButton(false)} />
    </>
  );
}

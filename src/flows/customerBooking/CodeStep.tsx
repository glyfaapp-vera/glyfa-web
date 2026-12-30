import { useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { useCountdown } from '@/hooks/useCountdown';
import { formatDayKey, formatLagosDayTime, formatLagosTime, lagosDateKey } from '@/lib/lagosTime';
import { formatCountdown, formatPhoneForDisplay } from '@/lib/phone';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookableService, CodeChannel } from '@/services/customerBookingTypes';
import { formatNaira } from '../services/serviceRules';
import { useBooking } from './bookingDraft';
import { endOf, payLine } from './bookingRules';
import { BookingBar, CheckIcon, DarkButton, Icon, StepHeading, SummaryCard } from './BookingParts';
import { useAfterNext } from './useAfterNext';
import calendar from '@/assets/icons/solar-calendar.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import user from '@/assets/icons/solar-user.svg';

const LENGTH = 6;
const code = copy.code;

// C.8: the code that confirms their phone, while the time is held
export function CodeStep({ service, personName }: { service: BookableService; personName: string | null }) {
  const { draft, update, go } = useBooking();
  const toast = useToast();
  const afterNext = useAfterNext();
  const attempt = draft.attempt!;
  const startsAt = draft.sent?.startsAt ?? draft.startsAt!;
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [expired, setExpired] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resendLeft = useCountdown(attempt.resendAt);
  const holdLeft = useCountdown(Date.parse(attempt.expiresAt));
  const phone = draft.sent ? formatPhoneForDisplay(draft.sent.phone) : draft.phone;
  const withWho = personName ? copy.summary.withPerson(service.name, personName) : copy.summary.withAnyone(service.name);
  const timedOut = expired || holdLeft === 0;

  async function verify() {
    if (value.length !== LENGTH || checking || timedOut) return;
    setChecking(true);
    setError(null);
    try {
      const result = await customerBookingApi.verifyCode(attempt, value);
      if (result.status === 'ok') {
        afterNext(result.next);
        return;
      }
      if (result.status === 'expired') setExpired(true);
      else {
        setError(code.wrong(result.triesLeft));
        setValue('');
        inputRef.current?.focus();
      }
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
      const sent = await customerBookingApi.resendCode(attempt, channel);
      update({ attempt: { ...attempt, channel: sent.channel, resendAt: sent.resendAt } });
      setValue('');
      toast({ tone: 'success', title: code.resent(sent.channel) });
    } catch (failure) {
      if (failure instanceof AuthApiError && failure.code === 'conflict') setExpired(true);
      else setError(requestErrorMessage(failure));
    }
    setSending(false);
  }

  function startAgain() {
    update({ attempt: null, attemptKey: null, sent: null, next: null, startsAt: null });
    go('time', { replace: true });
  }

  const verifyButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} loading={checking} disabled={timedOut} onClick={() => void verify()}>
      <CheckIcon />
      {code.verify}
    </DarkButton>
  );

  if (timedOut) {
    return (
      <div className="font-body flex min-w-0 flex-1 flex-col gap-5">
        <StepHeading title={code.expiredTitle} line={code.expiredBody} />
        <DarkButton className="self-start" onClick={startAgain}>
          {code.startAgain}
        </DarkButton>
      </div>
    );
  }

  const other: CodeChannel = attempt.channel === 'sms' ? 'whatsapp' : 'sms';
  return (
    <>
      <form
        noValidate
        className="flex min-w-0 flex-1 flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void verify();
        }}
      >
        <StepHeading title={code.title} line={code.sent(phone, attempt.channel)} />
        <CodeBoxes inputRef={inputRef} value={value} invalid={error !== null} onChange={(next) => setValue(next)} />
        {error && (
          <p role="alert" className="font-body -mt-2 text-[13px] text-[#bf2626]">
            {error}
          </p>
        )}
        <div className="font-body flex items-center justify-between gap-3 text-[13px]">
          {resendLeft > 0 ? (
            <p className="font-medium text-[#666666]">{code.resendIn(formatCountdown(resendLeft))}</p>
          ) : (
            <button type="button" disabled={sending} onClick={() => void resend(attempt.channel)} className="rounded font-semibold text-[#070b19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
              {code.resend}
            </button>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => void resend(other)}
            className="rounded font-semibold text-[#070b19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] disabled:cursor-not-allowed disabled:text-[#a6abb2] disabled:no-underline"
          >
            {other === 'sms' ? code.bySms : code.byWhatsApp}
          </button>
        </div>
        <div className="font-body flex items-center gap-3 rounded-[20px] bg-[#faffcc] px-4 py-3.5">
          <Icon src={clock} className="h-5 w-5" />
          <div>
            <p className="text-[14px] font-semibold text-[#070b19]">{code.holding(formatLagosTime(startsAt))}</p>
            <p className="mt-0.5 text-[13px] text-[#666666] italic">{code.forNext(Math.ceil(holdLeft / 60))}</p>
          </div>
        </div>
        <button type="submit" className="sr-only" tabIndex={-1}>
          {code.verify}
        </button>
      </form>

      <SummaryCard
        rows={[
          { icon: checkCircle, title: service.name, line: copy.services.meta(service.minutes, formatNaira(service.price)) },
          { icon: user, title: personName ?? copy.who.anyone },
          { icon: calendar, title: formatLagosDayTime(startsAt), line: copy.summary.until(formatLagosTime(endOf(startsAt, service.minutes))) },
        ]}
        total={formatNaira(service.price)}
        totalLine={payLine(service)}
        action={verifyButton(true)}
      />
      <BookingBar title={`${formatDayKey(lagosDateKey(startsAt))} · ${formatLagosTime(startsAt)}`} line={withWho} action={verifyButton(false)} />
    </>
  );
}

/** six boxes over one real input, so typing, pasting and autofill all work */
export function CodeBoxes({ value, invalid, onChange, inputRef }: { value: string; invalid: boolean; onChange: (value: string) => void; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <input
        ref={inputRef}
        autoFocus
        aria-label={code.label}
        aria-invalid={invalid || undefined}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={LENGTH}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, LENGTH))}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2 lg:max-w-[420px]">
        {Array.from({ length: LENGTH }, (_, index) => {
          const current = focused && index === Math.min(value.length, LENGTH - 1);
          return (
            <span
              key={index}
              className={cn(
                'font-head flex h-[58px] items-center justify-center rounded-[14px] bg-white text-[22px] font-semibold text-[#070b19] transition-colors duration-150',
                invalid ? 'border-[1.5px] border-[#bf2626]' : current ? 'border-[1.5px] border-[#070b19]' : 'border border-[#e2e4e9]',
              )}
            >
              {value[index] ?? ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

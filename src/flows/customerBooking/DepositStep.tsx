import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { useCountdown } from '@/hooks/useCountdown';
import { cn } from '@/lib/cn';
import { formatLagosDayTime, formatLagosTime } from '@/lib/lagosTime';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookableService, NextStep } from '@/services/customerBookingTypes';
import { formatNaira } from '../services/serviceRules';
import { useBooking, type PayMethod } from './bookingDraft';
import { endOf, isEmail } from './bookingRules';
import { BookingBar, CheckIcon, DarkButton, DesktopSteps, Field, Icon, StepHeading, SummaryCard } from './BookingParts';
import { useAfterNext } from './useAfterNext';
import calendar from '@/assets/icons/solar-calendar.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import danger from '@/assets/icons/solar-danger.svg';
import history from '@/assets/icons/solar-history.svg';
import smartphone from '@/assets/icons/solar-smartphone.svg';
import user from '@/assets/icons/solar-user.svg';
import wallet from '@/assets/icons/solar-wallet.svg';

const deposit = copy.deposit;

const METHODS: { id: PayMethod; icon: string }[] = [
  { id: 'card', icon: wallet },
  { id: 'transfer', icon: history },
  { id: 'ussd', icon: smartphone },
];

export type DepositNext = Extract<NextStep, { kind: 'deposit-choice' | 'email-required' | 'payment-required' }>;

/** what the deposit is, for the card, the summary and the bar */
function depositOf(service: BookableService, amount: number) {
  const due = amount || service.deposit.amount;
  return { amount: formatNaira(due), rest: formatNaira(Math.max(service.price - due, 0)) };
}

// C.8a (C.3a on desktop): after the code, when the service takes a deposit. the pick of card, transfer
// or USSD is kept but not sent: the backend takes no channel yet, so Paystack's page offers all three
export function DepositStep({ service, personName, step }: { service: BookableService; personName: string | null; step: DepositNext }) {
  const { draft, update } = useBooking();
  const toast = useToast();
  const afterNext = useAfterNext();
  const [email, setEmail] = useState(draft.email);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'pay' | 'skip' | null>(null);
  const optional = service.deposit.need === 'optional';
  // the details step's email goes with the payment; only without one is it asked for here
  const askEmail = step.kind === 'email-required' && !isEmail(draft.email);
  const money = depositOf(service, step.amount);

  async function pay() {
    if (!draft.attempt || busy) return;
    if (step.kind === 'payment-required') {
      setBusy('pay');
      window.location.assign(step.checkoutUrl);
      return;
    }
    const receipt = askEmail ? email.trim() : draft.email.trim();
    if (askEmail && !isEmail(receipt)) {
      setError(deposit.emailError);
      return;
    }
    setBusy('pay');
    try {
      const next = await customerBookingApi.chooseDeposit(draft.attempt, true, receipt || null);
      if (askEmail) update({ email: receipt });
      if (next.kind === 'payment-required') {
        update({ next });
        window.location.assign(next.checkoutUrl);
        return;
      }
      afterNext(next);
    } catch (failure) {
      toast({ tone: 'error', title: copy.review.startFailed, description: requestErrorMessage(failure) });
    }
    setBusy(null);
  }

  async function skip() {
    if (!draft.attempt || busy) return;
    setBusy('skip');
    try {
      afterNext(await customerBookingApi.chooseDeposit(draft.attempt, false, null));
    } catch (failure) {
      toast({ tone: 'error', title: copy.review.startFailed, description: requestErrorMessage(failure) });
      setBusy(null);
    }
  }

  const payButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} loading={busy === 'pay'} onClick={() => void pay()}>
      <CheckIcon />
      {deposit.pay(money.amount)}
    </DarkButton>
  );

  return (
    <PayLayout
      service={service}
      personName={personName}
      money={money}
      title={deposit.title}
      line={optional ? deposit.optionalLine(money.amount, service.name) : deposit.line(money.amount, service.name, money.rest)}
      onSubmit={() => void pay()}
      barTitle={deposit.barTitle}
      button={payButton}
      after={
        <>
          {askEmail && (
            <Field label={deposit.email} error={error ?? undefined}>
              {(props) => (
                <input
                  {...props}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder={deposit.emailPlaceholder}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError(null);
                  }}
                />
              )}
            </Field>
          )}
          {optional && (
            <Button variant="outline" fullWidth loading={busy === 'skip'} className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => void skip()}>
              {deposit.skip}
            </Button>
          )}
        </>
      }
    />
  );
}

/** C.8a and C.8b share everything but the heading, the banner and the button */
function PayLayout({
  service,
  personName,
  money,
  title,
  line,
  banner,
  after,
  onSubmit,
  barTitle,
  button,
}: {
  service: BookableService;
  personName: string | null;
  money: ReturnType<typeof depositOf>;
  title: string;
  line: string;
  banner?: ReactNode;
  after?: ReactNode;
  onSubmit: () => void;
  barTitle: string;
  button: (fullWidth: boolean) => ReactNode;
}) {
  const { draft, update } = useBooking();
  const startsAt = draft.sent?.startsAt ?? draft.startsAt ?? '';
  const withWho = personName ? copy.summary.withPerson(service.name, personName) : copy.summary.withAnyone(service.name);

  return (
    <>
      <form
        noValidate
        className="flex min-w-0 flex-1 flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <DesktopSteps step={4} />
        <StepHeading title={title} line={line} />
        {/* C.8b swaps the amount card for the banner */}
        {banner ?? (
          <div className="font-body flex flex-col gap-1 rounded-[16px] bg-[#070b19] p-[18px]">
            <p className="text-[12px] text-[#ccd1db]">{deposit.dueNow}</p>
            <p className="font-head text-[28px] leading-[34px] font-semibold text-white">{money.amount}</p>
            {startsAt && <p className="text-[12px] text-[#ccd1db]">{`${withWho} · ${formatLagosDayTime(startsAt)}`}</p>}
          </div>
        )}
        <div role="radiogroup" aria-label={deposit.payWith} className="font-body flex flex-col gap-2.5">
          <p className="text-[14px] font-semibold text-[#070b19]">{deposit.payWith}</p>
          {METHODS.map((method) => {
            const on = draft.payWith === method.id;
            const text = deposit.methods[method.id];
            return (
              <button
                key={method.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => update({ payWith: method.id })}
                className={cn(
                  'flex items-center gap-3 rounded-[14px] bg-white px-4 py-3.5 text-left transition-[border-color,box-shadow] duration-200',
                  'focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
                  on ? 'border-[1.5px] border-[#070b19]' : 'border border-[#e2e4e9] hover:border-[#b2b2b8]',
                )}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f3f4f6]">
                  <Icon src={method.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-[#070b19]">{text.title}</span>
                  <span className="mt-0.5 block text-[12px] text-[#666666]">{text.line}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                    on ? 'bg-[#070b19]' : 'border-[1.5px] border-[#b2b2b8]',
                  )}
                >
                  <span className={cn('h-2 w-2 rounded-full bg-white transition-transform duration-200', on ? 'scale-100' : 'scale-0')} />
                </span>
              </button>
            );
          })}
        </div>
        {after}
        <p className="font-body text-[12px] text-[#666666] italic">{deposit.safe}</p>
        <button type="submit" className="sr-only" tabIndex={-1}>
          {deposit.pay(money.amount)}
        </button>
      </form>

      <SummaryCard
        rows={[
          { icon: checkCircle, title: service.name, line: deposit.serviceLine(service.minutes, formatNaira(service.price), money.amount) },
          { icon: user, title: personName ?? copy.who.anyone },
          ...(startsAt ? [{ icon: calendar, title: formatLagosDayTime(startsAt), line: copy.summary.until(formatLagosTime(endOf(startsAt, service.minutes))) }] : []),
        ]}
        totalLabel={deposit.depositNow}
        total={money.amount}
        totalLine={deposit.restLater(money.rest)}
        action={button(true)}
      />
      <BookingBar title={barTitle} line={deposit.barLine(money.amount)} action={button(false)} />
    </>
  );
}

// back from the payment page: /book/:slug/paid?reference=...
export function PaidStep({ reference, service, personName }: { reference: string | null; service: BookableService | null; personName: string | null }) {
  const { business, draft, update, go } = useBooking();
  const afterNext = useAfterNext();
  const [retrying, setRetrying] = useState(false);
  const [state, setState] = useState<'checking' | 'failed' | 'pending' | 'review' | 'received'>('checking');
  const asked = useRef(false);
  const holdLeft = useCountdown(draft.attempt ? Date.parse(draft.attempt.expiresAt) : 0);

  function startAgain() {
    update({ attempt: null, attemptKey: null, sent: null, next: null, startsAt: null });
    go('time', { replace: true });
  }

  // C.8b Try again: the same payment page while the hold lasts, or wherever the attempt now stands
  async function retry() {
    if (!draft.attempt) return startAgain();
    setRetrying(true);
    if (draft.next?.kind === 'payment-required') {
      window.location.assign(draft.next.checkoutUrl);
      return;
    }
    try {
      const next = await customerBookingApi.resume(draft.attempt);
      if (next.kind === 'payment-required') {
        update({ next });
        window.location.assign(next.checkoutUrl);
        return;
      }
      afterNext(next);
    } catch (failure) {
      if (failure instanceof AuthApiError && failure.code === 'conflict') startAgain();
      else setRetrying(false);
    }
  }

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void (async () => {
      try {
        const status = reference ? await customerBookingApi.checkPayment(reference) : 'failed';
        if (status === 'paid' && draft.attempt) {
          const next = await customerBookingApi.resume(draft.attempt);
          if (next.kind === 'booked') {
            update({ booking: next.booking, next: null });
            go('booked', { replace: true });
            return;
          }
        }
        // paid without the booking in this tab (finished elsewhere): it's paid, the details went to WhatsApp
        setState(status === 'paid' ? 'received' : status === 'review' ? 'review' : status === 'pending' ? 'pending' : 'failed');
      } catch {
        setState('failed');
      }
    })();
  }, [reference, draft.attempt, update, go]);

  if (state === 'checking') {
    return (
      <div role="status" className="font-body flex min-w-0 flex-1 flex-col items-center gap-3 pt-16 text-center">
        <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#e2e4e9] border-t-[#070b19]" aria-hidden="true" />
        <p className="text-[16px] font-semibold text-[#070b19]">{deposit.returning}</p>
        <p className="text-[14px] text-[#666666]">{deposit.returningLine}</p>
      </div>
    );
  }
  if (state === 'review' || state === 'received') {
    return (
      <div className="font-body flex min-w-0 flex-1 flex-col gap-4">
        <StepHeading title={state === 'review' ? deposit.reviewTitle : deposit.receivedTitle} line={state === 'review' ? deposit.review(business.name) : deposit.received} />
      </div>
    );
  }
  if (state === 'pending') {
    return (
      <div className="font-body flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-center gap-3 rounded-[20px] bg-[#faffcc] px-4 py-3.5">
          <Icon src={clock} className="h-5 w-5" />
          <p className="text-[14px] text-[#070b19]">{deposit.pending}</p>
        </div>
      </div>
    );
  }

  // the hold ran out (or this tab never had it): nothing was taken, pick the time again
  if (!draft.attempt || !service || holdLeft === 0) {
    return (
      <div className="font-body flex min-w-0 flex-1 flex-col gap-5">
        <StepHeading title={deposit.goneTitle} line={deposit.goneBody} />
        <DarkButton className="self-start" onClick={startAgain}>
          {copy.code.startAgain}
        </DarkButton>
      </div>
    );
  }

  // C.8b (C.3b on desktop)
  const money = depositOf(service, draft.next && 'amount' in draft.next ? draft.next.amount : 0);
  const tryButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} loading={retrying} onClick={() => void retry()}>
      <CheckIcon />
      {deposit.tryAgain}
    </DarkButton>
  );
  return (
    <PayLayout
      service={service}
      personName={personName}
      money={money}
      title={deposit.failedTitle}
      line={deposit.failedBody(Math.ceil(holdLeft / 60))}
      banner={
        <div role="alert" className="font-body flex items-start gap-2.5 rounded-[12px] bg-[#ffeded] px-3.5 py-3">
          <Icon src={danger} className="mt-px h-[18px] w-[18px]" />
          <p className="text-[13px] text-[#991a1a]">{deposit.declined}</p>
        </div>
      }
      onSubmit={() => void retry()}
      barTitle={deposit.heldUntil(formatLagosTime(draft.attempt.expiresAt))}
      button={tryButton}
    />
  );
}

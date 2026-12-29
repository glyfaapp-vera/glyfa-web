import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookableService, NextStep } from '@/services/customerBookingTypes';
import { formatNaira } from '../services/serviceRules';
import { useBooking } from './bookingDraft';
import { DarkButton, Icon, StepHeading } from './BookingParts';
import { useAfterNext } from './useAfterNext';
import clock from '@/assets/icons/solar-clock-circle.svg';

const deposit = copy.deposit;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// TODO(design): C-01 to C-07 have no deposit screens. after the code: pay it (and an email for the
// receipt), or skip an optional one. paying goes to the payment page and comes back to PaidStep
export function DepositStep({ service, step }: { service: BookableService; step: Extract<NextStep, { kind: 'deposit-choice' | 'email-required' }> }) {
  const { business, draft } = useBooking();
  const toast = useToast();
  const afterNext = useAfterNext();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'pay' | 'skip' | null>(null);
  const optional = service.deposit.need === 'optional';
  const needsEmail = step.kind === 'email-required';
  const amount = formatNaira(step.amount || service.deposit.amount);

  async function choose(pay: boolean) {
    if (!draft.attempt || busy) return;
    if (pay && needsEmail && !EMAIL.test(email.trim())) {
      setError(deposit.emailError);
      return;
    }
    setBusy(pay ? 'pay' : 'skip');
    try {
      const next = await customerBookingApi.chooseDeposit(draft.attempt, pay, pay && needsEmail ? email.trim() : null);
      afterNext(next);
    } catch (failure) {
      toast({ tone: 'error', title: copy.review.startFailed, description: requestErrorMessage(failure) });
      setBusy(null);
    }
  }

  return (
    <form
      noValidate
      className="flex min-w-0 flex-1 flex-col gap-5 lg:max-w-[560px]"
      onSubmit={(event) => {
        event.preventDefault();
        void choose(true);
      }}
    >
      <StepHeading title={optional ? deposit.optionalTitle : deposit.title} line={optional ? deposit.optionalLine(amount) : deposit.line(amount, business.name)} />
      <div className="font-body flex items-center gap-3 rounded-[20px] bg-[#faffcc] px-[18px] py-4">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-[#666666]">{deposit.dueNow}</p>
          <p className="mt-0.5 text-[12px] text-[#666666] italic">{deposit.ofTotal(formatNaira(service.price))}</p>
        </div>
        <p className="font-head text-[22px] font-semibold text-[#070b19]">{amount}</p>
      </div>
      {needsEmail && (
        <div className="font-body flex flex-col gap-2">
          <label htmlFor="deposit-email" className="text-[13px] font-medium text-[#666666]">
            {deposit.email}
          </label>
          <input
            id="deposit-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={deposit.emailPlaceholder}
            value={email}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
            className={cn(
              'h-[54px] rounded-[16px] border bg-white px-4 text-[15px] font-medium text-[#070b19] outline-none placeholder:text-[#a6abb2] focus:border-[1.5px] focus:border-[#070b19]',
              error ? 'border-[1.5px] border-[#bf2626]' : 'border-[#e2e4e9]',
            )}
          />
          {error && <p className="text-[13px] text-[#bf2626]">{error}</p>}
        </div>
      )}
      <div className="flex flex-col gap-3 lg:flex-row">
        <DarkButton type="submit" fullWidth loading={busy === 'pay'}>
          {deposit.pay(amount)}
        </DarkButton>
        {optional && (
          <Button variant="outline" fullWidth loading={busy === 'skip'} className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => void choose(false)}>
            {deposit.skip}
          </Button>
        )}
      </div>
    </form>
  );
}

// back from the payment page: /book/:slug/paid?reference=...
export function PaidStep({ reference }: { reference: string | null }) {
  const { business, draft, update, go } = useBooking();
  const afterNext = useAfterNext();
  const [retrying, setRetrying] = useState(false);

  // try again: ask where the attempt stands (usually the payment page again), or pick a new time
  async function retry() {
    // the payment page is still open for this attempt until the hold runs out
    if (draft.next?.kind === 'payment-required' && draft.attempt && Date.parse(draft.attempt.expiresAt) > Date.now()) {
      window.location.assign(draft.next.checkoutUrl);
      return;
    }
    if (!draft.attempt) {
      go('time', { replace: true });
      return;
    }
    setRetrying(true);
    try {
      afterNext(await customerBookingApi.resume(draft.attempt));
    } catch {
      update({ attempt: null, attemptKey: null, sent: null, next: null, startsAt: null });
      go('time', { replace: true });
    }
  }
  const [state, setState] = useState<'checking' | 'failed' | 'pending' | 'review' | 'received'>('checking');
  const asked = useRef(false);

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
  return (
    <div className="font-body flex min-w-0 flex-1 flex-col gap-5">
      <StepHeading title={deposit.failedTitle} line={deposit.failedBody} />
      <DarkButton className="self-start" loading={retrying} onClick={() => void retry()}>
        {copy.retry}
      </DarkButton>
    </div>
  );
}

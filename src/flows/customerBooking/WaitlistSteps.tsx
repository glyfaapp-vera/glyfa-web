import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy } from '@/data/customerBookingCopy';
import { waitlistCopy as copy } from '@/data/waitlistCopy';
import { useCountdown } from '@/hooks/useCountdown';
import { formatDayKey, formatDayShortKey } from '@/lib/lagosTime';
import { formatCountdown, formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import type { BookableService, CodeChannel } from '@/services/customerBookingTypes';
import { waitlistApi } from '@/services/waitlistApi';
import { useBooking, type WaitlistChoice } from './bookingDraft';
import { checkDetails, formatPhoneTyping, type DetailsErrors } from './bookingRules';
import { BookingBar, CheckIcon, ContinueIcon, DarkButton, Field, Icon, StepHeading, SummaryCard } from './BookingParts';
import { CodeBoxes } from './CodeStep';
import { partsText, waitlistRows } from './WaitlistSheet';
import shield from '@/assets/icons/solar-shield-check.svg';

const details = customerBookingCopy.details;
const code = customerBookingCopy.code;
const LENGTH = 6;

/** the summary card while joining: nothing to pay */
function WaitlistSummary({ service, choice, personName, action }: { service: BookableService; choice: WaitlistChoice; personName: string | null; action: React.ReactNode }) {
  return <SummaryCard rows={waitlistRows(service, choice, personName)} total="" totalLabel={copy.summaryTotal} totalLine={copy.nothingToPay} action={action} />;
}

// M-21.1a Your details (30 Dec): name and number, then a code checks it
export function WaitlistDetailsStep({ service, choice, personName }: { service: BookableService; choice: WaitlistChoice; personName: string | null }) {
  const { business, draft, update, go } = useBooking();
  const toast = useToast();
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);

  async function send() {
    if (sending) return;
    const checked = checkDetails(draft.name, draft.phone);
    setErrors(checked.errors);
    setTried(true);
    if (!checked.e164 || checked.errors.name) return;
    setSending(true);
    try {
      const sent = await waitlistApi.startJoin(
        business.slug,
        { serviceId: service.id, memberId: choice.memberId, date: choice.date, parts: choice.parts, nextDayToo: choice.nextDayToo, name: draft.name.trim(), phone: checked.e164 },
        'whatsapp',
      );
      update({ waitlistCheck: sent });
      go('waitlist-code');
    } catch (failure) {
      const title = failure instanceof AuthApiError && failure.code === 'conflict' ? copy.alreadyWaiting : customerBookingCopy.returning.sendFailed;
      toast({ tone: 'error', title, description: failure instanceof AuthApiError && failure.code === 'conflict' ? undefined : requestErrorMessage(failure) });
      setSending(false);
    }
  }

  const recheck = (name: string, phone: string) => tried && setErrors(checkDetails(name, phone).errors);
  const sendButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} loading={sending} onClick={() => void send()}>
      {fullWidth && <CheckIcon />}
      {copy.sendCode}
      {!fullWidth && <ContinueIcon />}
    </DarkButton>
  );

  return (
    <>
      <form
        noValidate
        className="flex min-w-0 flex-1 flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <StepHeading title={copy.detailsTitle} line={copy.detailsLine(formatDayShortKey(choice.date))} />
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-4">
          <Field label={details.name} error={errors.name}>
            {(props) => (
              <input
                {...props}
                autoComplete="name"
                value={draft.name}
                onChange={(event) => {
                  update({ name: event.target.value });
                  recheck(event.target.value, draft.phone);
                }}
              />
            )}
          </Field>
          <Field label={details.phone} error={errors.phone} prefix={details.country}>
            {(props) => (
              <input
                {...props}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={draft.phone}
                onChange={(event) => {
                  const phone = formatPhoneTyping(event.target.value);
                  update({ phone });
                  recheck(draft.name, phone);
                }}
              />
            )}
          </Field>
        </div>
        <p className="font-body flex items-start gap-2.5 text-[12px] text-[#666666] italic lg:text-[13px]">
          <span className="hidden lg:inline-flex">
            <Icon src={shield} className="h-4 w-4 opacity-70" />
          </span>
          {copy.detailsNote}
        </p>
        <button type="submit" className="sr-only" tabIndex={-1}>
          {copy.sendCode}
        </button>
      </form>
      <WaitlistSummary service={service} choice={choice} personName={personName} action={sendButton(true)} />
      <BookingBar title={copy.barTitle(formatDayKey(choice.date))} line={copy.barLine(service.name, partsText(choice.parts))} action={sendButton(false)} />
    </>
  );
}

// M-21.1b Enter the code: nothing is held, so no hold line. checking it joins the line
export function WaitlistCodeStep({ service, choice, personName }: { service: BookableService; choice: WaitlistChoice; personName: string | null }) {
  const { draft, update, go } = useBooking();
  const navigate = useNavigate();
  const toast = useToast();
  const check = draft.waitlistCheck!;
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resendLeft = useCountdown(check.resendAt);
  const shown = formatPhoneForDisplay(check.phone);

  async function verify() {
    if (value.length !== LENGTH || checking) return;
    setChecking(true);
    setError(null);
    try {
      const result = await waitlistApi.verifyJoin(check, value);
      if (result.status === 'ok') {
        // the draft is left as it is: clearing it here would send the flow back to the time step before
        // the page changes. joining again replaces it
        navigate(`/waitlist/${encodeURIComponent(result.entry.id)}`, { state: { entry: result.entry } });
        return;
      }
      if (result.status === 'expired') {
        toast({ tone: 'error', title: copy.codeExpired });
        update({ waitlistCheck: null });
        go('waitlist', { replace: true });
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
      update({ waitlistCheck: await waitlistApi.resendJoin(check, channel) });
      setValue('');
      toast({ tone: 'success', title: code.resent(channel) });
    } catch (failure) {
      setError(requestErrorMessage(failure));
    }
    setSending(false);
  }

  const joinButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} loading={checking} onClick={() => void verify()}>
      <CheckIcon />
      {copy.joinButton}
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
        <button type="submit" className="sr-only" tabIndex={-1}>
          {copy.joinButton}
        </button>
      </form>
      <WaitlistSummary service={service} choice={choice} personName={personName} action={joinButton(true)} />
      <BookingBar title={customerBookingCopy.returning.sentTo(shown)} line={copy.barTitle(formatDayKey(choice.date))} action={joinButton(false)} />
    </>
  );
}

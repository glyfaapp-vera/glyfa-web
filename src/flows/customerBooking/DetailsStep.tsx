import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Switch } from '@/components/ui/Switch';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { formatDayKey, formatLagosDayTime, formatLagosTime, lagosDateKey } from '@/lib/lagosTime';
import { cn } from '@/lib/cn';
import type { BookableService } from '@/services/customerBookingTypes';
import { formatNaira } from '../services/serviceRules';
import { useBooking } from './bookingDraft';
import { checkDetails, endOf, formatPhoneTyping, payLine, type DetailsErrors } from './bookingRules';
import { BookingBar, CheckIcon, ContinueIcon, DarkButton, DesktopSteps, Icon, PhoneProgress, StepHeading, SummaryCard } from './BookingParts';
import { useStartAttempt } from './useStartAttempt';
import calendar from '@/assets/icons/solar-calendar.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import shield from '@/assets/icons/solar-shield-check.svg';
import user from '@/assets/icons/solar-user.svg';

const details = copy.details;

// C.6 (C.3 on desktop, where Confirm booking sends the code straight away)
export function DetailsStep({ service, personName }: { service: BookableService; personName: string | null }) {
  const { business, draft, update, go, isDesktop } = useBooking();
  const { start, starting } = useStartAttempt();
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [tried, setTried] = useState(false);
  const startsAt = draft.startsAt!;
  const ends = formatLagosTime(endOf(startsAt, service.minutes));
  const withWho = personName ? copy.summary.withPerson(service.name, personName) : copy.summary.withAnyone(service.name);

  function check() {
    const result = checkDetails(draft.name, draft.phone);
    setErrors(result.errors);
    setTried(true);
    return result.e164 !== null && !result.errors.name;
  }

  async function next() {
    if (!check()) return;
    if (isDesktop) await start();
    else go('review');
  }

  // after a first try, errors clear as they're fixed
  const recheck = (name: string, phone: string) => tried && setErrors(checkDetails(name, phone).errors);

  return (
    <>
      <form
        noValidate
        className="flex min-w-0 flex-1 flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void next();
        }}
      >
        <PhoneProgress step={4} />
        <DesktopSteps step={4} />
        <StepHeading title={details.title} line={details.line} />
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
        <Field label={details.note}>
          {(props) => <input {...props} placeholder={details.notePlaceholder} maxLength={2000} value={draft.note} onChange={(event) => update({ note: event.target.value })} />}
        </Field>
        <div className="font-body flex items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5 lg:bg-white">
          <Icon src={chat} className="h-5 w-5" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[#070b19]">{details.reminders}</p>
            <p className="mt-0.5 text-[13px] text-[#666666]">
              <span className="lg:hidden">{details.remindersLine}</span>
              <span className="hidden lg:inline">{details.remindersLineDesktop}</span>
            </p>
          </div>
          <Switch size="xl" whiteKnob checked={draft.reminders} label={details.reminders} onChange={(reminders) => update({ reminders })} />
        </div>
        <p className="font-body hidden items-center gap-2.5 text-[13px] text-[#666666] lg:flex">
          <Icon src={shield} className="h-4 w-4 opacity-70" />
          {details.privacy(business.name)}
        </p>
        {/* Enter submits; the visible buttons are in the bar and the summary */}
        <button type="submit" className="sr-only" tabIndex={-1}>
          {copy.continue}
        </button>
      </form>

      <SummaryCard
        rows={[
          { icon: checkCircle, title: service.name, line: copy.services.meta(service.minutes, formatNaira(service.price)) },
          { icon: user, title: personName ?? copy.who.anyone },
          { icon: calendar, title: formatLagosDayTime(startsAt), line: copy.summary.until(ends) },
        ]}
        total={formatNaira(service.price)}
        totalLine={payLine(service)}
        action={
          <DarkButton fullWidth loading={starting} onClick={() => void next()}>
            <CheckIcon />
            {copy.review.confirm}
          </DarkButton>
        }
      />
      <BookingBar
        title={`${formatDayKey(lagosDateKey(startsAt))} · ${formatLagosTime(startsAt)}`}
        line={withWho}
        action={
          <DarkButton onClick={() => void next()}>
            {copy.continue}
            <ContinueIcon />
          </DarkButton>
        }
      />
    </>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement>;

function Field({ label, error, prefix, children }: { label: string; error?: string; prefix?: string; children: (props: InputProps) => ReactNode }) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="font-body flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-medium text-[#666666]">
        {label}
      </label>
      <div
        className={cn(
          'flex h-[54px] items-center gap-3 rounded-[16px] border bg-white px-4 transition-colors duration-200',
          'focus-within:border-[1.5px] focus-within:border-[#070b19]',
          error ? 'border-[1.5px] border-[#bf2626]' : 'border-[#e2e4e9]',
        )}
      >
        {prefix && (
          <>
            <span className="shrink-0 text-[15px] font-medium whitespace-pre text-[#666666]">{prefix}</span>
            <span aria-hidden="true" className="h-[22px] w-px shrink-0 bg-[#e2e4e9]" />
          </>
        )}
        {children({
          id,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? errorId : undefined,
          className: 'min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#070b19] outline-none placeholder:text-[#a6abb2]',
        })}
      </div>
      {error && (
        <p id={errorId} className="text-[13px] text-[#bf2626]">
          {error}
        </p>
      )}
    </div>
  );
}

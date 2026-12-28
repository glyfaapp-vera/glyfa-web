import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { formatDayShortKey, formatLagosDayTime, formatLagosTime, lagosDateKey } from '@/lib/lagosTime';
import { formatPhoneForDisplay } from '@/lib/phone';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookableService, NextStep } from '@/services/customerBookingTypes';
import { formatNaira } from '../services/serviceRules';
import { useBooking, type BookingStep } from './bookingDraft';
import { checkDetails, endOf, payLine } from './bookingRules';
import { BookingBar, BookingSheet, CheckIcon, DarkButton, Icon, InfoNote, StepHeading } from './BookingParts';
import { useAfterNext } from './useAfterNext';
import { useStartAttempt } from './useStartAttempt';
import calendar from '@/assets/icons/solar-calendar.svg';
import smartphone from '@/assets/icons/solar-smartphone.svg';
import user from '@/assets/icons/solar-user.svg';

const review = copy.review;

// C.7: everything on one card before the code is sent (phones; desktop confirms from its details step)
export function ReviewStep({ service, personName }: { service: BookableService; personName: string | null }) {
  const { business, draft, go } = useBooking();
  const { start, starting } = useStartAttempt();
  const startsAt = draft.startsAt!;
  const phone = checkDetails(draft.name, draft.phone).e164;
  const rows: { icon: string; title: string; line: string; step: BookingStep; what: string }[] = [
    { icon: calendar, title: formatLagosDayTime(startsAt), line: copy.summary.until(formatLagosTime(endOf(startsAt, service.minutes))), step: 'time', what: copy.summary.when },
    { icon: user, title: personName ? copy.summary.withPerson(service.name, personName) : copy.summary.withAnyone(service.name), line: `${service.minutes} min`, step: 'who', what: copy.summary.who },
    { icon: smartphone, title: draft.name.trim(), line: phone ? formatPhoneForDisplay(phone) : draft.phone, step: 'details', what: copy.details.title },
  ];

  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <StepHeading title={review.title} line={[business.name, business.area].filter(Boolean).join(' · ')} />
        <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.07)]">
          {rows.map((row, index) => (
            <div key={row.step} className={cn('font-body flex items-center gap-3 px-4 py-[13px]', index > 0 && 'border-t border-[#e2e4e9]')}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#f4f5f7]">
                <Icon src={row.icon} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold break-words text-[#070b19]">{row.title}</p>
                <p className="mt-0.5 truncate text-[13px] text-[#666666]">{row.line}</p>
              </div>
              <button
                type="button"
                aria-label={review.changeWhat(row.what.toLowerCase())}
                onClick={() => go(row.step)}
                className="rounded px-1 text-[13px] font-semibold text-[#666666] transition-colors hover:text-[#070b19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
              >
                {review.change}
              </button>
            </div>
          ))}
        </div>
        <TotalBand service={service} />
        <InfoNote>{review.free}</InfoNote>
      </div>
      <BookingBar
        title={formatNaira(service.price)}
        line={payLine(service)}
        action={
          <DarkButton loading={starting} onClick={() => void start()}>
            <CheckIcon />
            {review.confirm}
          </DarkButton>
        }
      />
    </>
  );
}

export function TotalBand({ service }: { service: BookableService }) {
  return (
    <div className="font-body flex items-center gap-3 rounded-[20px] bg-[#faffcc] px-[18px] py-4">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-[#666666]">{copy.summary.total}</p>
        <p className="mt-0.5 text-[12px] text-[#666666] italic">{payLine(service)}</p>
      </div>
      <p className="font-head text-[22px] font-semibold text-[#070b19]">{formatNaira(service.price)}</p>
    </div>
  );
}

// C.10: the time went while they checked. the closest three, or all times
export function TakenSheet({ step }: { step: Extract<NextStep, { kind: 'select-time' }> }) {
  const { draft, update, go } = useBooking();
  const toast = useToast();
  const afterNext = useAfterNext();
  const [picked, setPicked] = useState(step.alternatives[0] ?? null);
  const [saving, setSaving] = useState(false);
  const lost = draft.sent?.startsAt ?? draft.startsAt ?? '';
  const lostTime = lost ? formatLagosTime(lost) : '';

  function seeAll() {
    update({ next: null, rechoosing: true, startsAt: null, date: lost ? lagosDateKey(lost) : null });
    go('time');
  }

  async function book() {
    if (!picked || !draft.attempt) return;
    setSaving(true);
    try {
      const next = await customerBookingApi.chooseTime(draft.attempt, picked, draft.memberId);
      update({ startsAt: picked });
      afterNext(next);
    } catch (error) {
      toast({ tone: 'error', title: review.startFailed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  return (
    <BookingSheet title={copy.taken.title} onClose={seeAll}>
      <p className="font-head mt-1 text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.taken.title}</p>
      <p className="font-body text-[14px] leading-5 text-[#666666]">
        {step.alternatives.length ? copy.taken.body(lostTime, step.memberName, lost ? formatDayShortKey(lagosDateKey(lost)) : '') : copy.taken.none(lostTime)}
      </p>
      {step.alternatives.length > 0 && (
        <div role="radiogroup" aria-label={copy.taken.title} className="grid grid-cols-3 gap-2.5">
          {step.alternatives.map((iso) => (
            <button
              key={iso}
              type="button"
              role="radio"
              aria-checked={iso === picked}
              onClick={() => setPicked(iso)}
              className={cn(
                'font-body h-11 rounded-[14px] text-[14px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
                iso === picked ? 'bg-[#070b19] font-semibold text-white' : 'border border-[#e2e4e9] bg-white font-medium text-[#070b19] hover:border-[#a6abb2]',
              )}
            >
              {formatLagosTime(iso)}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={seeAll} className="font-body self-start rounded text-[14px] font-semibold text-[#070b19] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
        {copy.taken.seeAll}
      </button>
      {picked && (
        <DarkButton fullWidth loading={saving} onClick={() => void book()}>
          <CheckIcon />
          {copy.taken.bookInstead(formatLagosTime(picked))}
        </DarkButton>
      )}
    </BookingSheet>
  );
}

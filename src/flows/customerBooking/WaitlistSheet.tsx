import { useState } from 'react';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { Switch } from '@/components/ui/Switch';
import { customerBookingCopy } from '@/data/customerBookingCopy';
import { waitlistCopy as copy } from '@/data/waitlistCopy';
import { cn } from '@/lib/cn';
import { formatDayKey, formatDayShortKey, weekdayOf } from '@/lib/lagosTime';
import { formatNaira } from '../services/serviceRules';
import type { BookableService, Provider } from '@/services/customerBookingTypes';
import { waitlistApi, type DayPart } from '@/services/waitlistApi';
import { useBooking, type WaitlistChoice } from './bookingDraft';
import { BookingSheet, DarkButton, Icon, type SummaryRow } from './BookingParts';
import history from '@/assets/icons/solar-history.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import user from '@/assets/icons/solar-user.svg';
import calendar from '@/assets/icons/solar-calendar.svg';

const PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening'];

const chip = (on: boolean) =>
  cn(
    'group h-[38px] rounded-full border px-3.5 text-[13px] transition-[background-color,border-color,color,transform] duration-200 focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none active:scale-95 motion-reduce:active:scale-100',
    on ? 'border-transparent bg-[#070b19] font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
  );

/** M-21.1's picks for one full day, shared by the phone's sheet and the desktop card */
export function useWaitlistChoice(date: string, nextOpen: string | null) {
  const { draft, update, go } = useBooking();
  const [parts, setParts] = useState<DayPart[]>(['morning', 'afternoon']);
  const [memberId, setMemberId] = useState<string | null>(draft.memberId);
  const [nextDayToo, setNextDayToo] = useState(Boolean(nextOpen) && waitlistApi.support.nextDay);
  const choice: WaitlistChoice = { date, parts: parts.length === PARTS.length ? [] : parts, memberId, nextDayToo: nextDayToo && Boolean(nextOpen) };

  // 30 Dec: name and number come next, on Your details, then a code checks the number
  function continueToDetails() {
    update({ waitlist: choice, waitlistCheck: null });
    go('waitlist');
  }

  /** fresh picks each time the waitlist opens, for the day and person chosen then */
  function reset() {
    setParts(['morning', 'afternoon']);
    setMemberId(draft.memberId);
    setNextDayToo(Boolean(nextOpen) && waitlistApi.support.nextDay);
  }

  return { parts, setParts, memberId, setMemberId, nextDayToo, setNextDayToo, choice, continueToDetails, reset };
}

export type WaitlistPicks = ReturnType<typeof useWaitlistChoice>;

/** "morning or afternoon", "any time" */
export const partsText = (parts: readonly DayPart[]) => copy.partsText(parts).toLowerCase();

/** the summary card's rows while joining a waitlist: the service, who, and the day */
export function waitlistRows(service: BookableService, choice: WaitlistChoice, personName: string | null): SummaryRow[] {
  return [
    { icon: checkCircle, title: service.name, line: customerBookingCopy.services.meta(service.minutes, formatNaira(service.price)) },
    { icon: user, title: personName ?? customerBookingCopy.who.anyone },
    { icon: calendar, title: copy.summaryDay(formatDayKey(choice.date)), line: copy.summaryLine(partsText(choice.parts), personName ?? copy.anyoneLower) },
  ];
}

function WaitlistFields({ service, date, nextOpen, people, picks, heading }: { service: BookableService; date: string; nextOpen: string | null; people: Provider[]; picks: WaitlistPicks; heading: 'sheet' | 'card' }) {
  const { parts, setParts, memberId, setMemberId, nextDayToo, setNextDayToo } = picks;
  const day = formatDayShortKey(date);
  const anyTime = parts.length === 0 || parts.length === PARTS.length;

  function togglePart(part: DayPart) {
    setParts((current) => (current.includes(part) ? current.filter((item) => item !== part) : PARTS.filter((item) => item === part || current.includes(item))));
  }

  return (
    <>
      <div>
        <p className={cn('font-head font-semibold text-[#070b19]', heading === 'card' ? 'text-[26px] leading-[33px]' : 'text-[22px] leading-[33px]')}>{copy.sheetTitle(day)}</p>
        <p className="mt-4 text-[14px] text-[#666666] lg:text-[16px]">{copy.sheetLine(service.name, service.minutes)}</p>
      </div>

      <div className="flex flex-col gap-2.5">
        <p className="text-[13px] font-medium text-[#666666] lg:text-[14px]">{copy.whatTimes}</p>
        <div role="group" aria-label={copy.whatTimes} className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={anyTime} onClick={() => setParts(anyTime ? ['morning'] : [...PARTS])} className={chip(anyTime)}>
            {copy.anyTime}
          </button>
          {PARTS.map((part) => {
            const on = !anyTime && parts.includes(part);
            return (
              <button key={part} type="button" aria-pressed={on} onClick={() => (anyTime ? setParts([part]) : togglePart(part))} className={chip(on)}>
                {copy.parts[part]}
              </button>
            );
          })}
        </div>
      </div>

      {people.length > 1 && (
        <div className="flex flex-col gap-2.5">
          <p className="text-[13px] font-medium text-[#666666] lg:text-[14px]">{copy.with}</p>
          <div role="radiogroup" aria-label={copy.with} className="relative flex flex-wrap gap-2">
            <GooeyPill activeKey={memberId ?? 'anyone'} fill="bg-[#070b19]" />
            {[{ id: null, name: copy.anyone }, ...people.map((person) => ({ id: person.id as string | null, name: person.name }))].map((option) => {
              const on = option.id === memberId;
              return (
                <button key={option.id ?? 'anyone'} type="button" role="radio" aria-checked={on} data-goo-active={on} onClick={() => setMemberId(option.id)} className={cn(chip(on), on && 'bg-transparent')}>
                  <span className={gooeyLabel}>{option.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TODO(backend): the API has no next-day option yet, so it's left out where it can't be kept */}
      {nextOpen && waitlistApi.support.nextDay && (
        <div className="flex items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[#070b19] lg:text-[16px]">{copy.nextDay(formatDayShortKey(nextOpen))}</p>
            <p className="mt-0.5 text-[13px] text-[#666666] lg:text-[15px]">{copy.nextDayLine(weekdayOf(date))}</p>
          </div>
          <Switch checked={nextDayToo} onChange={setNextDayToo} label={copy.nextDay(formatDayShortKey(nextOpen))} size="xl" whiteKnob className="shrink-0" />
        </div>
      )}

      <DarkButton fullWidth onClick={picks.continueToDetails}>
        <Icon src={history} className="h-[18px] w-[18px] invert" />
        {copy.continue}
      </DarkButton>
    </>
  );
}

type FormProps = { service: BookableService; date: string; nextOpen: string | null; people: Provider[]; picks: WaitlistPicks };

// M-21.1 on phones: a sheet over the day
export function WaitlistSheet({ onClose, ...props }: FormProps & { onClose: () => void }) {
  return (
    <BookingSheet title={copy.sheetTitle(formatDayShortKey(props.date))} onClose={onClose}>
      <div className="font-body flex flex-col gap-4">
        <WaitlistFields {...props} heading="sheet" />
      </div>
    </BookingSheet>
  );
}

// M-21.1 on desktop (30 Dec): a card under the days, with the summary on the right
export function WaitlistCard(props: FormProps) {
  return (
    <section aria-label={copy.sheetTitle(formatDayShortKey(props.date))} className="font-body flex flex-col gap-5 rounded-[28px] border border-[#e2e4e9] bg-white p-10">
      <WaitlistFields {...props} heading="card" />
    </section>
  );
}

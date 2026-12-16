import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { calendarCopy } from '@/data/calendarCopy';
import { bookingSpan, toMinutes, workingWindow } from '@/lib/availability';
import type { Availability, CalendarBooking, TeamPerson } from '@/services/availabilityTypes';
import { formatDay } from '../calendarRules';
import { formatHour, formatHourRange, joinNames, nextVisit } from '../visitRules';

const copy = calendarCopy.visitCalendar;
const PANEL = 'flex flex-col gap-3.5 rounded-[20px] border border-[#dce2eb] bg-white p-5';
const PANEL_TITLE = 'font-head text-[18px] font-semibold leading-[1.5] text-[#070b19]';

interface FreeTimesPanelProps {
  person: TeamPerson;
  dateKey: string;
  availability: Availability | undefined;
  bookings: CalendarBooking[];
  freeTimes: string[] | null;
  closed: boolean;
}

// M-14.4: beside one person's day
export function FreeTimesPanel({ person, dateKey: key, availability, bookings, freeTimes, closed }: FreeTimesPanelProps) {
  const window = availability ? workingWindow(availability, key) : null;
  return (
    <aside className={PANEL}>
      <h2 className={PANEL_TITLE}>{copy.personAndDay(person.name, formatDay(key))}</h2>
      {window ? (
        <>
          <p className="font-body min-h-4 text-[13px] leading-4 text-[#4c5b73]">
            {freeTimes && copy.dayCount(copy.visits(bookings.length), freeTimes.length, formatHourRange(window.start, window.end, 'to'))}
          </p>
          {freeTimes && freeTimes.length > 0 && (
            <ul aria-label={copy.openTimesLabel} className="flex flex-wrap gap-2">
              {freeTimes.map((time) => (
                <li key={time} className="font-body rounded-[10px] border border-[#dce2eb] px-3.5 py-2 text-[14px] font-semibold leading-[17px] text-[#070b19]">
                  {formatHour(toMinutes(time))}
                </li>
              ))}
            </ul>
          )}
          {/* DESIGN-PENDING: the owner's "book a visit" flow isn't designed yet */}
          <Button fullWidth className="h-10 lg:h-10">
            <ButtonIcon name="plus" />
            {copy.bookWith(person.name)}
          </Button>
        </>
      ) : (
        <p className="font-body text-[13px] text-[#4c5b73]">{closed ? copy.closedDayOff : copy.timeOffAllDay}</p>
      )}
    </aside>
  );
}

// M-14.6: staff's own day at a glance
export function TodayPanel({ dateKey: key, isToday, bookings, freeTimes }: { dateKey: string; isToday: boolean; bookings: CalendarBooking[]; freeTimes: string[] | null }) {
  const next = nextVisit(bookings, new Date());
  const time = next && formatHour(bookingSpan(next).start);
  return (
    <aside className={PANEL}>
      <h2 className={PANEL_TITLE}>{isToday ? copy.todayIs(formatDay(key)) : formatDay(key)}</h2>
      <Count value={bookings.length} label={copy.visitsWord(bookings.length)} />
      {freeTimes && <Count value={freeTimes.length} label={copy.freeTimesWord(freeTimes.length)} />}
      {next && time && (
        <div className="font-body flex flex-col gap-1 rounded-[14px] bg-[#e2f8fd] p-3.5">
          <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{isToday ? copy.next(next.customerFirstName, time) : copy.first(next.customerFirstName, time)}</p>
          <p className="text-[13px] leading-4 text-[#4c5b73]">{copy.nextLine(next.service, next.status === 'pending')}</p>
        </div>
      )}
    </aside>
  );
}

function Count({ value, label }: { value: number; label: string }) {
  return (
    <p className="flex h-16 items-center gap-2.5 px-3.5">
      <span className="font-head text-[24px] font-semibold text-[#070b19]">{value}</span>
      <span className="font-body text-[14px] text-[#4c5b73]">{label}</span>
    </p>
  );
}

export function NotWorkingCard({ closed }: { closed: boolean }) {
  return (
    <p className="font-body rounded-[20px] border border-dashed border-[#dce2eb] bg-white px-5 py-12 text-center text-[15px] font-semibold text-[#4c5b73]">
      {closed ? copy.closedDayOff : copy.timeOffAllDay}
    </p>
  );
}

interface EmptyDayCardProps {
  dateKey: string;
  people: TeamPerson[];
  availability: Record<string, Availability>;
  closed: boolean;
  onShare: () => void;
}

// M-14.5, over the empty grid. TODO(design): the illustration is still a placeholder, so it's left out
export function EmptyDayCard({ dateKey: key, people, availability, closed, onShare }: EmptyDayCardProps) {
  const free = people.filter((person) => availability[person.id] && workingWindow(availability[person.id]!, key));
  const windows = free.map((person) => workingWindow(availability[person.id]!, key)!);
  const open = !closed && free.length > 0;
  return (
    // centred over the people columns, clear of the hour labels and names
    <div className="pointer-events-none absolute bottom-5 left-[76px] right-5 top-[78px] flex items-center justify-center">
      <div className="pointer-events-auto flex w-full max-w-[420px] flex-col items-center gap-3 rounded-[24px] border border-[#dce2eb] bg-white p-7 text-center shadow-[0_8px_24px_rgba(5,13,31,0.08)]">
        <h2 className="font-head text-[22px] font-semibold leading-[1.5] text-[#070b19]">{copy.emptyTitle(formatDay(key))}</h2>
        <p className="font-body text-[14px] leading-[17px] text-[#4c5b73]">
          {open
            ? copy.emptyFree(
                joinNames(free.map((person) => person.name)),
                free.length > 1,
                formatHourRange(Math.min(...windows.map((item) => item.start)), Math.max(...windows.map((item) => item.end)), 'to'),
              )
            : copy.emptyClosed}
        </p>
        {open && (
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button variant="outline" className="h-10 border-[#070b19] bg-[#070b19] text-white hover:text-[#070b19] lg:h-10 [&_img]:invert [&_img]:transition hover:[&_img]:invert-0" onClick={onShare}>
              <ButtonIcon name="share" />
              {copy.shareLink}
            </Button>
            {/* DESIGN-PENDING: the owner's "book a visit" flow isn't designed yet */}
            <Button variant="outline" className="h-10 lg:h-10">
              <ButtonIcon name="plus" />
              {copy.bookVisit}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

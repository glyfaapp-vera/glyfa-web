import { calendarCopy } from '@/data/calendarCopy';
import { bookingSpan, parseDateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { Availability, CalendarBooking, TeamPerson } from '@/services/availabilityTypes';
import { formatDay, formatShortTime } from '../calendarRules';
import { StatusDot, Visit } from '../DayGrid';
import { WeekCellButton } from '../mobile/WeekViews';
import { formatHourRange, initialOf, listDay, weekCell } from '../visitRules';

const copy = calendarCopy.visitCalendar;
const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const COLUMNS = 'grid grid-cols-[110px_repeat(7,minmax(0,1fr))] gap-2 xl:grid-cols-[150px_repeat(7,minmax(0,1fr))]';

interface WeekProps {
  days: string[];
  today: string;
  availability: Record<string, Availability>;
  bookings: CalendarBooking[];
  /** the business's closed days */
  closed: (key: string) => boolean;
}

// M-14.3: a row per person, a column per day
export function WeekTable({ days, today, people, availability, bookings, closed, onOpenDay }: WeekProps & { people: TeamPerson[]; onOpenDay: (personId: string, key: string) => void }) {
  return (
    <section className="flex flex-col gap-2 rounded-[20px] border border-[#dce2eb] bg-white p-5">
      <div className={COLUMNS}>
        <span />
        {days.map((key) => (
          <DayLabel key={key} dateKey={key} today={key === today} className="h-14 rounded-[10px]" />
        ))}
      </div>

      {people.map((person) => (
        <div key={person.id} className={COLUMNS}>
          <p className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden="true" className="font-head flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#edf1f6] text-[13.6px] font-semibold text-[#070b19]">
              {initialOf(person.name)}
            </span>
            <span className="font-body truncate text-[14px] font-semibold text-[#070b19]">{person.name}</span>
          </p>
          {days.map((key) => {
            const own = bookings.filter((booking) => booking.staffId === person.id && bookingSpan(booking).key === key);
            if (closed(key) && own.length === 0) {
              return (
                <p key={key} className="font-body flex h-[84px] items-center justify-center rounded-[8px] text-[10px] font-semibold text-[#4c5b73]">
                  {copy.closed}
                </p>
              );
            }
            return (
              <WeekCellButton
                key={key}
                className="h-[84px]"
                cell={weekCell(availability[person.id], own, key, formatShortTime)}
                label={copy.openDay(person.name, formatDay(key))}
                onClick={() => onOpenDay(person.id, key)}
              />
            );
          })}
        </div>
      ))}

      <p className="font-body flex items-center gap-2 text-[12px] leading-[15px] text-[#4c5b73]">
        <StatusDot waiting size={8} />
        {copy.waitingDotWide}
      </p>
    </section>
  );
}

interface WeekTimelineProps extends WeekProps {
  person: TeamPerson;
  onOpenDay: (key: string) => void;
  onOpen: (booking: CalendarBooking) => void;
}

// M-14.7: one person's week, a row per day
export function WeekTimeline({ days, today, person, availability, bookings, closed, onOpenDay, onOpen }: WeekTimelineProps) {
  return (
    <ul className="overflow-hidden rounded-[20px] border border-[#dce2eb] bg-white">
      {days.map((key) => {
        const day = listDay(availability[person.id], bookings, key, closed(key));
        return (
          <li key={key} className="flex items-center gap-5 border-t border-[#dce2eb] px-5 py-3.5 first:border-t-0">
            <button
              type="button"
              onClick={() => onOpenDay(key)}
              aria-label={copy.openDay(person.name, formatDay(key))}
              className="shrink-0 rounded-[12px] transition hover:bg-[#fdffe3] active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
            >
              <DayLabel dateKey={key} today={key === today} className="h-[52px] w-14 rounded-[12px]" />
            </button>
            {day.kind === 'visits' ? (
              <div className="flex min-w-0 flex-1 flex-wrap gap-2.5">
                {day.visits.map((visit) => {
                  const span = bookingSpan(visit);
                  return (
                    <Visit
                      key={visit.id}
                      compact
                      className="h-10 w-60 max-w-full"
                      booking={visit}
                      title={calendarCopy.calendar.bookingTitle(formatShortTime(visit.startsAt), visit.customerFirstName)}
                      range={formatHourRange(span.start, span.end)}
                      onOpen={onOpen}
                    />
                  );
                })}
              </div>
            ) : (
              <p className={cn('font-body text-[14px] text-[#4c5b73]', day.kind !== 'empty' && 'font-semibold')}>
                {day.kind === 'empty' ? copy.noVisitsYet : day.kind === 'off' ? copy.timeOffAllDay : copy.closedDayOff}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function DayLabel({ dateKey: key, today, className }: { dateKey: string; today: boolean; className?: string }) {
  const date = parseDateKey(key);
  return (
    <span className={cn('flex flex-col items-center justify-center text-[#070b19]', today && 'bg-[#eeff00]', className)}>
      <span className={cn('font-body text-[12px] font-medium leading-[15px]', !today && 'text-[#4c5b73]')}>{weekdayFormat.format(date)}</span>
      <span className="font-head text-[18px] font-semibold leading-[27px]">{date.getDate()}</span>
    </span>
  );
}

import type { ReactNode } from 'react';
import { calendarCopy } from '@/data/calendarCopy';
import { bookingSpan, parseDateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { Availability, CalendarBooking, TeamPerson } from '@/services/availabilityTypes';
import { formatDay, formatShortTime } from '../calendarRules';
import { StatusDot } from '../DayGrid';
import { initialOf, listDay, weekCell, type WeekCell } from '../visitRules';

const copy = calendarCopy.visitCalendar;
const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });

interface WeekProps {
  days: string[];
  today: string;
  availability: Record<string, Availability>;
  bookings: CalendarBooking[];
  /** the business's closed days */
  closed: (key: string) => boolean;
}

// M-14.3: a row per day, a Cal/Week cell per person. tap a cell for that person's day
export function WeekGrid({ days, today, people, availability, bookings, closed, onOpenDay }: WeekProps & { people: TeamPerson[]; onOpenDay: (personId: string, key: string) => void }) {
  return (
    <div className="flex w-full flex-col gap-[5px]">
      <div className="flex items-center gap-1.5">
        <span className="w-[46px] shrink-0" />
        {people.map((person) => (
          <span key={person.id} className="flex min-w-0 flex-1 items-center gap-1.5">
            <span aria-hidden="true" className="font-body flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#edf1f6] text-[10px] font-semibold text-[#070b19]">
              {initialOf(person.name)}
            </span>
            <span className="font-body truncate text-[12px] font-semibold text-[#070b19]">{person.name}</span>
          </span>
        ))}
      </div>

      {days.map((key) => {
        const dayBookings = bookings.filter((booking) => bookingSpan(booking).key === key);
        return (
          <div key={key} className="flex items-start gap-1.5">
            <DayLabel dateKey={key} today={key === today} className="h-[42px] w-[46px]" />
            {closed(key) && dayBookings.length === 0 ? (
              <p className="font-body flex h-[42px] flex-1 items-center justify-center rounded-[8px] bg-white text-[10px] font-semibold text-[#4c5b73]">{copy.closed}</p>
            ) : (
              people.map((person) => (
                <WeekCellButton
                  key={person.id}
                  cell={weekCell(availability[person.id], dayBookings.filter((booking) => booking.staffId === person.id), key, formatShortTime)}
                  label={copy.openDay(person.name, formatDay(key))}
                  onClick={() => onOpenDay(person.id, key)}
                />
              ))
            )}
          </div>
        );
      })}

      <p className="font-body mt-[9px] flex items-center gap-1.5 text-[11px] text-[#4c5b73]">
        <StatusDot waiting />
        {copy.waitingDot}
      </p>
    </div>
  );
}

/** Cal/Week cell, also used by the desktop week */
export function WeekCellButton({ cell, label, onClick, className }: { cell: WeekCell; label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'font-body flex h-[42px] min-w-0 flex-1 flex-col items-start justify-center overflow-hidden rounded-[8px] border pl-2 pr-1.5 py-[5px] text-left leading-[normal] transition active:scale-[0.97] motion-reduce:active:scale-100',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-1',
        cell.kind === 'off' ? 'border-dashed border-[#dce2eb] bg-white' : 'border-[#dce2eb]',
        cell.kind === 'visits' && 'gap-[3px] bg-white',
        className,
      )}
    >
      {cell.kind === 'visits' ? (
        <>
          <span className="flex items-center gap-1 text-[11px] font-semibold text-[#070b19]">
            {copy.visits(cell.count)}
            {cell.waiting && <StatusDot waiting size={6} />}
          </span>
          <span className="flex gap-[3px] overflow-hidden">
            {cell.times.map((time) => (
              <span key={time} className="shrink-0 rounded-[4px] bg-[#edf1f6] px-1 py-px text-[9px] font-medium text-[#070b19]">
                {time}
              </span>
            ))}
            {cell.more > 0 && <span className="shrink-0 px-1 py-px text-[9px] font-medium text-[#4c5b73]">+{cell.more}</span>}
          </span>
        </>
      ) : (
        <span className={cn('text-[10px] text-[#4c5b73]', cell.kind === 'off' && 'font-semibold')}>{cell.kind === 'off' ? copy.timeOff : copy.free}</span>
      )}
    </button>
  );
}

// M-14.7: one person's week as a list. tap a day to open it
export function WeekList({ days, today, person, availability, bookings, closed, onOpenDay }: WeekProps & { person: TeamPerson; onOpenDay: (key: string) => void }) {
  return (
    <ul className="flex w-full flex-col gap-2">
      {days.map((key) => {
        const day = listDay(availability[person.id], bookings, key, closed(key));
        return (
          <li key={key}>
            <button
              type="button"
              onClick={() => onOpenDay(key)}
              aria-label={copy.openDay(person.name, formatDay(key))}
              className={cn(
                'font-body flex w-full items-center gap-3 rounded-[12px] border border-[#dce2eb] bg-white py-2 pl-2 pr-3 text-left transition active:scale-[0.99] motion-reduce:active:scale-100',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-1',
                day.kind === 'off' && 'border-dashed',
              )}
            >
              <DayLabel dateKey={key} today={key === today} className="h-10 w-[42px]" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">{listText(day)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function listText(day: ReturnType<typeof listDay>): ReactNode {
  switch (day.kind) {
    case 'visits':
      return day.visits.map((visit) => (
        <span key={visit.id} className="flex items-center gap-2 text-[13px] font-medium text-[#070b19]">
          <StatusDot waiting={visit.status === 'pending'} size={6} />
          <span className="truncate">{copy.listVisit(formatShortTime(visit.startsAt), visit.customerFirstName, visit.service)}</span>
        </span>
      ));
    case 'empty':
      return <span className="text-[13px] text-[#4c5b73]">{copy.noVisitsYet}</span>;
    case 'off':
      return <span className="text-[13px] font-semibold text-[#4c5b73]">{copy.timeOffAllDay}</span>;
    case 'closed':
      return <span className="text-[13px] font-semibold text-[#4c5b73]">{copy.closedDayOff}</span>;
  }
}

function DayLabel({ dateKey: key, today, className }: { dateKey: string; today: boolean; className?: string }) {
  const date = parseDateKey(key);
  return (
    <span className={cn('font-body flex shrink-0 flex-col items-center justify-center rounded-[10px] leading-tight text-[#070b19]', today && 'bg-[#eeff00]', className)}>
      <span className={cn('text-[10px] font-medium', !today && 'text-[#4c5b73]')}>{weekdayFormat.format(date)}</span>
      <span className="text-[14px] font-semibold">{date.getDate()}</span>
    </span>
  );
}

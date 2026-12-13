import { useEffect, useState, type CSSProperties } from 'react';
import { calendarCopy } from '@/data/calendarCopy';
import { blockTimeCopy } from '@/data/slotCopy';
import { bookingSpan, breaksOn, toMinutes, workingWindow } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { Availability, CalendarBooking, TeamPerson, TimeBlock } from '@/services/availabilityTypes';
import { blockBox, formatHour, formatHourRange, gridRange, HOUR_PX, initialOf, minutesToY, visitSize, type GridRange } from './mobileCalendarRules';

const copy = calendarCopy.mobile;
/** room for the person headers in the Everyone view */
const HEADER_PX = 44;
const SINGLE_TOP_PX = 8;
const LABEL_PX = 34;

interface DayGridProps {
  dateKey: string;
  isToday: boolean;
  people: TeamPerson[];
  availability: Record<string, Availability>;
  bookings: CalendarBooking[];
  blocks: TimeBlock[];
  /** one column per person with name headers (owner, Everyone) */
  columns: boolean;
  onOpen?: (booking: CalendarBooking) => void;
}

// M-14.1 / 14.4 / 14.6: hour lines, then each person's visits, breaks and time off
export function DayGrid({ dateKey: key, isToday, people, availability, bookings, blocks, columns, onOpen }: DayGridProps) {
  const now = useNowMinutes(isToday);
  const windows = people.map((person) => availability[person.id] && workingWindow(availability[person.id]!, key)).filter(Boolean) as { start: number; end: number }[];
  const range = gridRange(windows, bookings.map(bookingSpan));
  if (!range) return null;

  const top = columns ? HEADER_PX : SINGLE_TOP_PX;
  const hours = Array.from({ length: (range.end - range.start) / 60 + 1 }, (_, index) => range.start + index * 60);
  const height = top + (hours.length - 1) * HOUR_PX + 6;
  const showNow = now !== null && now >= range.start && now <= range.end;

  return (
    <div className="relative w-full" style={{ height }}>
      {hours.map((minutes) => (
        <div key={minutes} aria-hidden="true">
          <span className="absolute h-px bg-[#dce2eb]" style={{ left: LABEL_PX, right: 0, top: top + minutesToY(minutes, range) }} />
          <span className="font-body absolute left-0 text-[10px] font-medium leading-none text-[#4c5b73]" style={{ top: top + minutesToY(minutes, range) - 5 }}>
            {formatHour(minutes)}
          </span>
        </div>
      ))}

      <div className="absolute inset-y-0 right-0 flex gap-1.5" style={{ left: LABEL_PX }}>
        {people.map((person) => (
          <PersonColumn
            key={person.id}
            dateKey={key}
            isToday={isToday}
            person={person}
            availability={availability[person.id]}
            bookings={bookings.filter((booking) => booking.staffId === person.id)}
            blocks={blocks.filter((block) => block.staffId === person.id)}
            range={range}
            top={top}
            header={columns}
            onOpen={onOpen}
          />
        ))}
      </div>

      {showNow && (
        <div aria-hidden="true">
          <span className="absolute right-0 h-[2px] bg-[#e53340]" style={{ left: LABEL_PX - 4, top: top + minutesToY(now, range) - 1 }} />
          <span className="absolute h-2 w-2 rounded-full bg-[#e63340]" style={{ left: LABEL_PX - 8, top: top + minutesToY(now, range) - 4 }} />
        </div>
      )}
    </div>
  );
}

interface PersonColumnProps {
  dateKey: string;
  isToday: boolean;
  person: TeamPerson;
  availability: Availability | undefined;
  bookings: CalendarBooking[];
  blocks: TimeBlock[];
  range: GridRange;
  top: number;
  header: boolean;
  onOpen?: (booking: CalendarBooking) => void;
}

function PersonColumn({ dateKey: key, isToday, person, availability, bookings, blocks, range, top, header, onOpen }: PersonColumnProps) {
  const working = availability ? workingWindow(availability, key) : null;
  const off = !working && bookings.length === 0;
  const breaks = availability && working ? breaksOn(availability, key) : [];
  const at = (box: { top: number; height: number }): CSSProperties => ({ top: top + box.top, height: box.height });

  return (
    <div className="relative min-w-0 flex-1">
      {header && (
        <div className="absolute left-0 top-0.5 flex max-w-full items-center gap-1.5 overflow-hidden">
          <span
            aria-hidden="true"
            className={cn('font-body flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#edf1f6] text-[11px] font-semibold text-[#070b19]', off && 'opacity-60')}
          >
            {initialOf(person.name)}
          </span>
          <span className="font-body flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[12px] font-semibold text-[#070b19]">{person.name}</span>
            <span className="truncate text-[10px] text-[#4c5b73]">{off ? (isToday ? copy.offToday : copy.off) : copy.visits(bookings.length)}</span>
          </span>
        </div>
      )}

      {off && (
        <div
          className="font-body absolute inset-x-0 flex flex-col items-center justify-center gap-0.5 rounded-[8px] border border-dashed border-[#dce2eb] bg-white text-[#4c5b73]"
          style={{ top, height: minutesToY(range.end, range) }}
        >
          <span className="text-[11px] font-semibold">{copy.timeOff}</span>
          <span className="text-[10px]">{copy.allDay}</span>
        </div>
      )}

      {breaks.map((item) => (
        <GreyBlock key={item.id} style={at(blockBox(toMinutes(item.start), toMinutes(item.end), range, 25.5))}>
          {item.label}
        </GreyBlock>
      ))}

      {blocks.map((block) => {
        const span = bookingSpan(block);
        return (
          <GreyBlock key={block.id} style={at(blockBox(span.start, span.end, range, 25.5))}>
            {blockTimeCopy.reasons[block.reason]}
          </GreyBlock>
        );
      })}

      {bookings.map((booking) => {
        const span = bookingSpan(booking);
        const box = blockBox(span.start, span.end, range);
        return <Visit key={booking.id} booking={booking} range={formatHourRange(span.start, span.end)} style={at(box)} {...visitSize(box.height)} onOpen={onOpen} />;
      })}
    </div>
  );
}

function GreyBlock({ style, children }: { style: CSSProperties; children: string }) {
  return (
    <p
      className="font-body absolute inset-x-0 overflow-hidden text-ellipsis whitespace-nowrap rounded-[8px] border border-dashed border-[#dce2eb] bg-white pl-[9px] pr-1.5 pt-[3px] text-[10px] font-medium text-[#4c5b73]"
      style={style}
    >
      {children}
    </p>
  );
}

interface VisitProps {
  booking: CalendarBooking;
  range: string;
  style: CSSProperties;
  compact: boolean;
  showTime: boolean;
  onOpen?: (booking: CalendarBooking) => void;
}

// Cal/Visit: confirmed = solid tint with a teal bar, waiting for customer = dashed yellow
function Visit({ booking, range, style, compact, showTime, onOpen }: VisitProps) {
  const waiting = booking.status === 'pending';
  return (
    <button
      type="button"
      onClick={() => onOpen?.(booking)}
      aria-label={copy.openVisit(range, booking.customerFirstName)}
      style={style}
      className={cn(
        'font-body absolute inset-x-0 flex flex-col overflow-hidden rounded-[10px] pl-2.5 pr-[7px] text-left transition active:scale-[0.98] motion-reduce:active:scale-100',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-1',
        compact ? 'justify-center' : 'gap-0.5 py-1.5',
        waiting ? 'border-[1.2px] border-dashed border-[#b8a800] bg-[#fffee5]' : 'bg-[#e2f8fd]',
      )}
    >
      {!waiting && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-[#00bddb]" />}
      <span className="flex w-full items-center gap-1">
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[#070b19]">
          {booking.customerFirstName}
          {compact && <span className="ml-1.5 text-[10.5px] font-normal text-[#4c5b73]">{booking.service}</span>}
        </span>
        <StatusDot waiting={waiting} />
      </span>
      {!compact && <span className="w-full truncate text-[10.5px] text-[#4c5b73]">{booking.service}</span>}
      {!compact && showTime && <span className="w-full truncate text-[10px] font-medium text-[#4c5b73]">{range}</span>}
    </button>
  );
}

export function StatusDot({ waiting, size = 7 }: { waiting: boolean; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn('shrink-0 rounded-full', waiting ? 'border border-[#b8a800] bg-[#eeff00]' : 'bg-[#00bddb]')}
      style={{ width: size, height: size }}
    />
  );
}

/** minutes after midnight, ticking each minute while the day shown is today */
function useNowMinutes(active: boolean): number | null {
  const read = () => {
    const date = new Date();
    return date.getHours() * 60 + date.getMinutes();
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(read()), 60_000);
    return () => window.clearInterval(id);
  }, [active]);
  return active ? now : null;
}

export function Legend() {
  return (
    <div className="font-body flex items-center gap-3.5 text-[11px] text-[#4c5b73]">
      <span className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-[11px] w-4 rounded-[3px] border border-[#00bddb] bg-[#e2f8fd]" />
        {copy.confirmed}
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-[11px] w-4 rounded-[3px] border border-dashed border-[#b8a800] bg-[#fffee5]" />
        {copy.waitingForCustomer}
      </span>
    </div>
  );
}

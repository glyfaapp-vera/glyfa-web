import { useEffect, useState, type CSSProperties } from 'react';
import { calendarCopy } from '@/data/calendarCopy';
import { blockTimeCopy } from '@/data/slotCopy';
import { bookingSpan, breaksOn, toMinutes, workingWindow } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { Availability, CalendarBooking, TeamPerson, TimeBlock } from '@/services/availabilityTypes';
import { blockBox, formatHour, DESKTOP_SCALE, formatHourRange, gridRange, initialOf, minutesToY, PHONE_SCALE, visitSize, type GridRange, type GridScale } from './visitRules';

const copy = calendarCopy.visitCalendar;

interface GridSizes {
  scale: GridScale;
  /** room for the person headers in the Everyone view */
  header: number;
  singleTop: number;
  /** hour labels */
  label: number;
  /** smallest break or block that still fits its name */
  minBlock: number;
}

const PHONE: GridSizes = { scale: PHONE_SCALE, header: 44, singleTop: 8, label: 34, minBlock: 25.5 };
const DESKTOP: GridSizes = { scale: DESKTOP_SCALE, header: 58, singleTop: 6, label: 56, minBlock: 26 };
const DEFAULT_RANGE: GridRange = { start: 9 * 60, end: 17 * 60 };

interface DayGridProps {
  dateKey: string;
  isToday: boolean;
  people: TeamPerson[];
  availability: Record<string, Availability>;
  bookings: CalendarBooking[];
  blocks: TimeBlock[];
  /** one column per person with name headers (owner, Everyone) */
  columns: boolean;
  /** desktop sizes */
  wide?: boolean;
  onOpen?: (booking: CalendarBooking) => void;
}

// M-14.1 / 14.4 / 14.6: hour lines, then each person's visits, breaks and time off
export function DayGrid({ dateKey: key, isToday, people, availability, bookings, blocks, columns, wide = false, onOpen }: DayGridProps) {
  const sizes = wide ? DESKTOP : PHONE;
  const { scale } = sizes;
  const now = useNowMinutes(isToday);
  const windows = people.map((person) => availability[person.id] && workingWindow(availability[person.id]!, key)).filter(Boolean) as { start: number; end: number }[];
  // desktop keeps its grid on a closed day, behind the empty card
  const range = gridRange(windows, bookings.map(bookingSpan)) ?? (wide ? DEFAULT_RANGE : null);
  if (!range) return null;

  const top = columns ? sizes.header : sizes.singleTop;
  const hours = Array.from({ length: (range.end - range.start) / 60 + 1 }, (_, index) => range.start + index * 60);
  const height = top + (hours.length - 1) * scale.hour + 6;
  const showNow = now !== null && now >= range.start && now <= range.end;

  return (
    <div className="relative w-full" style={{ height }}>
      {hours.map((minutes) => (
        <div key={minutes} aria-hidden="true">
          <span className="absolute h-px bg-[#dce2eb]" style={{ left: sizes.label, right: 0, top: top + minutesToY(minutes, range, scale) }} />
          <span
            className={cn('font-body absolute left-0 font-medium text-[#4c5b73]', wide ? 'text-[12px]' : 'text-[10px]', 'leading-none')}
            style={{ top: top + minutesToY(minutes, range, scale) - (wide ? 6 : 5) }}
          >
            {formatHour(minutes)}
          </span>
        </div>
      ))}

      <div className={cn('absolute inset-y-0 right-0 flex', wide ? 'gap-3' : 'gap-1.5')} style={{ left: sizes.label }}>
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
            sizes={sizes}
            wide={wide}
            top={top}
            header={columns}
            onOpen={onOpen}
          />
        ))}
      </div>

      {showNow && (
        <div aria-hidden="true">
          <span className="absolute right-0 h-[2px] bg-[#e53340]" style={{ left: sizes.label - (wide ? 6 : 4), top: top + minutesToY(now, range, scale) - 1 }} />
          <span
            className={cn('absolute rounded-full bg-[#e53340]', wide ? 'h-2.5 w-2.5' : 'h-2 w-2')}
            style={{ left: sizes.label - (wide ? 10 : 8), top: top + minutesToY(now, range, scale) - (wide ? 5 : 4) }}
          />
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
  sizes: GridSizes;
  wide: boolean;
  top: number;
  header: boolean;
  onOpen?: (booking: CalendarBooking) => void;
}

function PersonColumn({ dateKey: key, isToday, person, availability, bookings, blocks, range, sizes, wide, top, header, onOpen }: PersonColumnProps) {
  const { scale, minBlock } = sizes;
  const working = availability ? workingWindow(availability, key) : null;
  const off = !working && bookings.length === 0;
  const breaks = availability && working ? breaksOn(availability, key) : [];
  const at = (box: { top: number; height: number }): CSSProperties => ({ top: top + box.top, height: box.height });

  return (
    <div className="relative min-w-0 flex-1">
      {header && (
        <div className={cn('absolute left-0 flex max-w-full items-center overflow-hidden', wide ? 'top-1 gap-2.5' : 'top-0.5 gap-1.5')}>
          <span
            aria-hidden="true"
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full bg-[#edf1f6] font-semibold text-[#070b19]',
              wide ? 'font-head h-8 w-8 text-[12.8px]' : 'font-body h-[26px] w-[26px] text-[11px]',
              off && !wide && 'opacity-60',
            )}
          >
            {initialOf(person.name)}
          </span>
          <span className="font-body flex min-w-0 flex-col leading-tight">
            <span className={cn('truncate font-semibold text-[#070b19]', wide ? 'text-[14px]' : 'text-[12px]')}>{person.name}</span>
            <span className={cn('truncate text-[#4c5b73]', wide ? 'text-[12px]' : 'text-[10px]')}>
              {off ? (isToday ? copy.offToday : copy.off) : wide && bookings.length === 0 ? copy.free : copy.visits(bookings.length)}
            </span>
          </span>
        </div>
      )}

      {off && (
        <div
          className={cn(
            'font-body absolute inset-x-0 flex flex-col items-center justify-center border border-dashed border-[#dce2eb] bg-white text-[#4c5b73]',
            wide ? 'gap-1 rounded-[12px]' : 'gap-0.5 rounded-[8px]',
          )}
          style={{ top, height: minutesToY(range.end, range, scale) }}
        >
          <span className={cn('font-semibold', wide ? 'text-[15px]' : 'text-[11px]')}>{copy.timeOff}</span>
          <span className={wide ? 'text-[13px]' : 'text-[10px]'}>{copy.allDay}</span>
        </div>
      )}

      {breaks.map((item) => (
        <GreyBlock key={item.id} wide={wide} style={at(blockBox(toMinutes(item.start), toMinutes(item.end), range, scale, minBlock))}>
          {item.label}
        </GreyBlock>
      ))}

      {blocks.map((block) => {
        const span = bookingSpan(block);
        return (
          <GreyBlock key={block.id} wide={wide} style={at(blockBox(span.start, span.end, range, scale, minBlock))}>
            {blockTimeCopy.reasons[block.reason]}
          </GreyBlock>
        );
      })}

      {bookings.map((booking) => {
        const span = bookingSpan(booking);
        const box = blockBox(span.start, span.end, range, scale);
        return <Visit key={booking.id} booking={booking} range={formatHourRange(span.start, span.end)} className="absolute inset-x-0" style={at(box)} {...visitSize(box.height)} onOpen={onOpen} />;
      })}
    </div>
  );
}

function GreyBlock({ style, wide, children }: { style: CSSProperties; wide: boolean; children: string }) {
  return (
    <p
      className={cn(
        'font-body absolute inset-x-0 overflow-hidden text-ellipsis whitespace-nowrap border border-dashed border-[#dce2eb] bg-white font-medium text-[#4c5b73]',
        wide ? 'flex items-center rounded-[10px] px-3 text-[12px]' : 'rounded-[8px] pl-[9px] pr-1.5 pt-[3px] text-[10px]',
      )}
      style={style}
    >
      {children}
    </p>
  );
}

interface VisitProps {
  booking: CalendarBooking;
  range: string;
  className?: string;
  style?: CSSProperties;
  /** "10am · Ada" in the desktop week list, otherwise just the name */
  title?: string;
  compact: boolean;
  showTime?: boolean;
  onOpen?: (booking: CalendarBooking) => void;
}

// Cal/Visit: confirmed = solid tint with a teal bar, waiting for customer = dashed yellow
export function Visit({ booking, range, className, style, title, compact, showTime = false, onOpen }: VisitProps) {
  const waiting = booking.status === 'pending';
  return (
    <button
      type="button"
      onClick={() => onOpen?.(booking)}
      aria-label={copy.openVisit(range, booking.customerFirstName)}
      style={style}
      className={cn(
        'font-body relative flex flex-col overflow-hidden rounded-[10px] pl-2.5 pr-[7px] text-left transition active:scale-[0.98] motion-reduce:active:scale-100',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-1',
        compact ? 'justify-center' : 'gap-0.5 py-1.5',
        waiting ? 'border-[1.2px] border-dashed border-[#b8a800] bg-[#fffee5]' : 'bg-[#e2f8fd]',
        className,
      )}
    >
      {!waiting && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-[#00bddb]" />}
      <span className="flex w-full items-center gap-1">
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[#070b19]">
          {title ?? booking.customerFirstName}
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

export function Legend({ wide = false }: { wide?: boolean }) {
  return (
    <div className={cn('font-body flex items-center text-[#4c5b73]', wide ? 'gap-[18px] text-[12px]' : 'gap-3.5 text-[11px]')}>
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

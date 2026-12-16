import { useId, type ReactNode } from 'react';
import { useDialog } from '@/components/ui/useDialog';
import { teamHoursCopy } from '@/data/teamHoursCopy';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { CalendarBooking } from '@/services/availabilityTypes';
import type { BookingToSort, Decision, Decisions } from '@/services/teamHoursTypes';
import { formatDay, formatShortTime } from '../calendar/calendarRules';
import { RateChips } from '../commission/RateParts';

const TAG_TONES = {
  yellow: 'bg-[#f6ff99] text-[#070b19]',
  grey: 'bg-[#edf1f6] text-[#070b19]',
  muted: 'bg-[#edf1f6] text-[#4c5b73]',
  green: 'bg-[#e0f7e5] text-[#147a3d]',
  red: 'bg-[#ffeded] text-[#bf2626]',
};

export function Tag({ tone = 'grey', children }: { tone?: keyof typeof TAG_TONES; children: ReactNode }) {
  return <span className={cn('font-body inline-flex min-h-[23px] shrink-0 items-center rounded-full px-2.5 py-1 text-[12px] font-semibold leading-[15px]', TAG_TONES[tone])}>{children}</span>;
}

/** the desktop pages' one-line note */
export function Note({ icon, title, tone = 'grey', className, children }: { icon: string; title?: string; tone?: 'grey' | 'green'; className?: string; children: ReactNode }) {
  return (
    <div role={tone === 'green' ? 'status' : undefined} className={cn('font-body flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[13px] leading-4 text-[#070b19]', tone === 'green' ? 'bg-[#e0f7e5]' : 'bg-[#edf1f6]', className)}>
      <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      <div className={title ? undefined : 'font-medium'}>
        {title && <p className="mb-0.5 text-[14px] font-semibold leading-[17px]">{title}</p>}
        {children}
      </div>
    </div>
  );
}

/** desktop only, phones get a page. always open: it's there while its step is */
export function HoursDialog({ title, description, icon, onClose, className, children }: { title: string; description: string; icon?: string; onClose: () => void; className?: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className={cn(
        'm-auto max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-[24px] border-0 bg-white p-7 shadow-[0_16px_40px_rgba(5,13,31,0.22)]',
        'backdrop:bg-[#0a0d1a]/45 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in',
        className,
      )}
    >
      {icon && (
        <span className="mb-4 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#f6ff99]">
          <img src={icon} alt="" aria-hidden="true" className="h-[23px] w-[23px]" />
        </span>
      )}
      <h2 id={titleId} className="font-head text-[24px] font-semibold leading-[1.5] text-[#070b19]">
        {title}
      </h2>
      <p className="font-body mt-4 mb-4 text-[14px] leading-[17px] text-[#4c5b73]">{description}</p>
      {children}
    </dialog>
  );
}

/** "Sat 21 Nov, 1pm · Tola" */
export const bookingTitle = (booking: CalendarBooking) => teamHoursCopy.clash.row(formatDay(dateKey(new Date(booking.startsAt))), formatShortTime(booking.startsAt), booking.customerFirstName);

/** one booking, its line under it and a tag */
export function BookingRow({ booking, line, tag, className }: { booking: CalendarBooking; line: string; tag: ReactNode; className?: string }) {
  return (
    <div className={cn('font-body flex items-start justify-between gap-3 max-lg:items-center max-lg:rounded-[14px] max-lg:border max-lg:border-[#dce2eb] max-lg:bg-white max-lg:px-[15px] max-lg:py-3.5', className)}>
      <div className="min-w-0">
        <p className="text-[14px] font-medium leading-[22px] text-[#070b19] lg:text-[15px] lg:font-semibold lg:leading-[18px]">{bookingTitle(booking)}</p>
        <p className="mt-0.5 text-[12px] leading-5 text-[#4c5b73] lg:text-[13px] lg:leading-4">{line}</p>
      </div>
      {tag}
    </div>
  );
}

const REBOOK = 'rebook';
const toValue = (decision: Decision | undefined) => (!decision ? null : decision.kind === 'rebook' ? REBOOK : decision.memberId);

interface SortBookingsProps {
  bookings: BookingToSort[];
  decisions: Decisions;
  onDecide: (bookingId: string, decision: Decision) => void;
  line: (booking: CalendarBooking) => string;
  renderTag: (decided: boolean) => ReactNode;
}

/** who takes each booking. flat on phones, a card each on desktop */
export function SortBookings({ bookings, decisions, onDecide, line, renderTag }: SortBookingsProps) {
  return (
    <ul className="flex flex-col gap-3.5 lg:gap-4">
      {bookings.map(({ booking, takers }) => (
        <li key={booking.id} className="flex flex-col gap-2 lg:gap-2.5 lg:rounded-[16px] lg:border lg:border-[#dce2eb] lg:bg-white lg:px-4 lg:py-3.5">
          <BookingRow booking={booking} line={line(booking)} tag={renderTag(Boolean(decisions[booking.id]))} />
          <RateChips
            label={bookingTitle(booking)}
            options={[...takers.map((person) => person.id), REBOOK]}
            value={toValue(decisions[booking.id])}
            format={(id) => takers.find((person) => person.id === id)?.name ?? teamHoursCopy.clash.rebook}
            onChange={(id) => onDecide(booking.id, id === REBOOK ? { kind: 'rebook' } : { kind: 'give', memberId: id })}
          />
        </li>
      ))}
    </ul>
  );
}

export const allSorted = (bookings: readonly BookingToSort[], decisions: Readonly<Record<string, unknown>>) => bookings.every(({ booking }) => decisions[booking.id]);

/** phones: fills the screen so the actions sit at the bottom */
export const fullStepClass = 'animate-step flex flex-col max-lg:min-h-[calc(100dvh-7rem)]';
/** the design's page headings on desktop */
export const wideHeadingClass = 'mb-0 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-1 lg:[&>p]:text-[15px]';

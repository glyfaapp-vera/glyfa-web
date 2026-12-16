import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Pager } from '@/components/ui/Pager';
import { staffBookingCopy } from '@/data/staffBookingCopy';
import { useClientList } from '@/hooks/usePagedList';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { BookingMark } from '@/services/bookingTypes';
import type { HomeBooking } from '@/services/homeTypes';
import { formatDay, formatShortTime } from '../calendar/calendarRules';
import { isOnDay, visitState } from './visitMarks';
import { markTimes, VisitTag } from './VisitParts';

const copy = staffBookingCopy;

interface BookingGroupsProps {
  bookings: HomeBooking[];
  /** the one being saved */
  busyId?: string | null;
  /** left out in the owner's preview: nothing can be opened or marked there */
  onMark?: (booking: HomeBooking, mark: BookingMark) => void;
  /** the preview sits in a narrow column, so it keeps the phone cards */
  compact?: boolean;
}

/** a staff member's bookings under a heading for each day (M-33.1) */
export function BookingGroups({ bookings, busyId = null, onMark, compact = false }: BookingGroupsProps) {
  const list = useClientList<HomeBooking, HTMLDivElement>(bookings);
  const today = dateKey(new Date());
  const days = new Map<string, HomeBooking[]>();
  for (const booking of list.page.items) {
    const key = dateKey(new Date(booking.startsAt));
    days.set(key, [...(days.get(key) ?? []), booking]);
  }
  return (
    <div ref={list.listRef} className={cn('flex scroll-mt-24 flex-col gap-3.5', !compact && 'lg:gap-2.5')}>
      {[...days].map(([key, items]) => (
        <section key={key} className={cn('flex flex-col gap-3.5', !compact && 'lg:gap-2.5')}>
          <h2 className="font-body text-[13px] font-semibold leading-4 text-[#4c5b73]">
            {key !== today ? (
              formatDay(key)
            ) : (
              <>
                <span className={compact ? undefined : 'lg:hidden'}>{copy.home.today}</span>
                {!compact && <span className="hidden lg:inline">{copy.home.todayLong(formatDay(key))}</span>}
              </>
            )}
          </h2>
          <ul className={cn('flex flex-col gap-3.5', !compact && 'lg:gap-2.5')}>
            {items.map((booking) => (
              <li key={booking.id}>
                <BookingRow booking={booking} busy={busyId !== null} saving={busyId === booking.id} onMark={onMark} compact={compact} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Pager page={list.page.page} totalPages={list.page.totalPages} onPage={list.goToPage} />
    </div>
  );
}

function BookingRow({ booking, busy, saving, onMark, compact }: { booking: HomeBooking; busy: boolean; saving: boolean; onMark: BookingGroupsProps['onMark']; compact: boolean }) {
  const state = visitState(booking);
  const today = isOnDay(booking, new Date());
  const day = formatDay(dateKey(new Date(booking.startsAt)));
  const time = formatShortTime(booking.startsAt);
  const what = copy.visit.title(booking.service, booking.customerFirstName);
  const times = markTimes(booking);
  const open = state === 'confirmed' || state === 'pending';
  const canAct = Boolean(onMark) && today && (open || state === 'arrived');
  const wide = !compact;
  const link = 'after:absolute after:inset-0 after:rounded-[16px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#070b19]';
  const to = `/app/bookings/${booking.id}`;
  // phones: "Tue 17 Nov, 10am" over what it is. desktop: the time in its own column
  const button = cn('relative z-10 h-10 rounded-[12px] px-2 text-[14px]', wide && 'lg:h-[35px] lg:px-3.5 lg:text-[13px] lg:[&_img]:h-4 lg:[&_img]:w-4');
  return (
    <div className={cn('font-body relative flex flex-col gap-3 rounded-[16px] border border-[#dce2eb] bg-white p-4 transition-colors', onMark && 'hover:bg-[#fdffe3]', wide && 'lg:min-h-[63px] lg:flex-row lg:items-center lg:gap-4 lg:py-3')}>
      <div className="flex min-w-0 flex-1 items-start justify-between gap-2.5 lg:items-center lg:gap-4">
        {wide && <p className="font-head hidden w-16 shrink-0 text-[16px] font-semibold leading-6 text-[#070b19] lg:block">{time}</p>}
        <div className="min-w-0 flex-1">
          <p className={cn('text-[16px] font-semibold leading-[19px] text-[#070b19]', wide && 'lg:hidden')}>{onMark ? <Link to={to} className={link}>{copy.visit.whenValue(day, time)}</Link> : copy.visit.whenValue(day, time)}</p>
          <p className={cn('mt-0.5 text-[14px] leading-[17px] text-[#4c5b73]', wide && 'lg:hidden')}>{what}</p>
          {wide && (
            <>
              <p className="hidden truncate text-[15px] font-semibold leading-[18px] text-[#070b19] lg:block">
                <Link to={to} className={link}>
                  {what}
                </Link>
              </p>
              <p className="mt-0.5 hidden text-[12px] leading-[15px] text-[#4c5b73] lg:block">{times ?? (today ? day : copy.home.onTheDay)}</p>
            </>
          )}
        </div>
        <VisitTag booking={booking} />
      </div>
      {canAct && (
        <div className={cn('grid auto-cols-fr grid-flow-col gap-2', wide && 'lg:flex lg:auto-cols-auto')}>
          {open && (
            <Button variant="outline" className={button} loading={saving} disabled={busy} onClick={() => onMark!(booking, 'arrived')}>
              {wide && <span className="hidden lg:inline"><ButtonIcon name="check" /></span>}
              {copy.row.arrived}
            </Button>
          )}
          <Button variant="outline" className={button} loading={saving && !open} disabled={busy || open} onClick={() => onMark!(booking, 'done')}>
            {copy.row.done}
          </Button>
          {open && (
            <Button variant="outline" className={button} disabled={busy} onClick={() => onMark!(booking, 'no-show')}>
              {wide && <span className="hidden lg:inline"><ButtonIcon name={busy ? 'block-disabled' : 'block'} /></span>}
              {copy.row.noShow}
            </Button>
          )}
        </div>
      )}
      {times && <p className={cn('text-[13px] leading-4 text-[#4c5b73]', wide && 'lg:hidden', canAct && 'order-first hidden')}>{times}</p>}
      {!today && open && <p className={cn('text-[13px] leading-4 text-[#4c5b73]', wide && 'lg:hidden')}>{copy.visit.onTheDay}</p>}
    </div>
  );
}

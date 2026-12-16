import type { ReactNode } from 'react';
import { staffBookingCopy } from '@/data/staffBookingCopy';
import { cn } from '@/lib/cn';
import type { HomeBooking } from '@/services/homeTypes';
import { formatShortTime } from '../calendar/calendarRules';
import { visitState, type VisitState } from './visitMarks';
import check from '@/assets/icons/check.svg';

const TONES: Record<VisitState, string> = {
  confirmed: 'bg-[#e0f8fd] text-[#00738c]',
  pending: 'bg-[#f6ff99] text-[#070b19]',
  cancelled: 'bg-[#edf1f6] text-[#4c5b73]',
  arrived: 'bg-[#edf1f6] text-[#070b19]',
  done: 'bg-[#e0f7e5] text-[#147a3d]',
  'no-show': 'bg-[#ffeded] text-[#bf2626]',
};

export function VisitTag({ booking }: { booking: Pick<HomeBooking, 'status' | 'marks'> }) {
  const state = visitState(booking);
  return <span className={cn('font-body inline-flex min-h-[23px] shrink-0 items-center rounded-full px-2.5 py-1 text-[12px] font-semibold leading-[15px]', TONES[state])}>{staffBookingCopy.status[state]}</span>;
}

/** "Arrived 10:02am · Done 11:58am". null when nothing was marked */
export function markTimes({ marks }: Pick<HomeBooking, 'marks'>): string | null {
  if (!marks) return null;
  const { times } = staffBookingCopy.marked;
  const parts = [marks.arrivedAt && times.arrived(formatShortTime(marks.arrivedAt)), marks.doneAt && times.done(formatShortTime(marks.doneAt)), marks.noShowAt && times.noShow(formatShortTime(marks.noShowAt))];
  return parts.filter(Boolean).join(' · ') || null;
}

export function SavedNote({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p role="status" className={cn('font-body flex items-start gap-2.5 rounded-[14px] bg-[#e0f7e5] px-3.5 py-3 text-[13px] font-medium leading-4 text-[#070b19]', className)}>
      <img src={check} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      <span className="pt-px">{children}</span>
    </p>
  );
}

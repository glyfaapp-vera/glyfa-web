import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { calendarCopy } from '@/data/calendarCopy';
import { bookingSpan } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { formatPhoneForDisplay } from '@/lib/phone';
import type { CalendarBooking } from '@/services/availabilityTypes';
import { formatNaira } from '../services/serviceRules';
import { formatDay } from './calendarRules';
import { formatHourRange, whatsAppLink } from './visitRules';

const copy = calendarCopy.visitCalendar.sheet;

interface VisitDialogProps {
  /** null = closed */
  booking: CalendarBooking | null;
  onClose: () => void;
  labelledBy: string;
  className: string;
  children: (booking: CalendarBooking) => ReactNode;
}

// M-14.2's shell: native <dialog> for focus and Escape. a bottom sheet on phones, a side panel on desktop
export function VisitDialog({ booking, onClose, labelledBy, className, children }: VisitDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdrop = useRef(false);
  // keep the last visit on screen while it closes
  const [shown, setShown] = useState<CalendarBooking | null>(booking);
  if (booking && booking !== shown) setShown(booking);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (booking && !dialog.open) dialog.showModal();
    if (!booking && dialog.open) dialog.close();
  }, [booking]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const backdrop = event.target === event.currentTarget && pressStartedOnBackdrop.current;
        pressStartedOnBackdrop.current = false;
        if (backdrop) onClose();
      }}
      className={cn('border-0 bg-white p-0 motion-safe:backdrop:animate-backdrop-in', className)}
    >
      {shown && children(shown)}
    </dialog>
  );
}

export function VisitStatus({ booking, className }: { booking: CalendarBooking; className?: string }) {
  const waiting = booking.status === 'pending';
  return (
    <p
      className={cn(
        'font-body self-start rounded-full px-3 font-semibold',
        waiting ? 'border border-dashed border-[#b8a800] bg-[#fffee5] text-[#6b6200]' : 'bg-[#e0f8fd] text-[#00738c]',
        className,
      )}
    >
      {waiting ? copy.waitingFor(booking.customerFirstName) : copy.confirmedBy(booking.customerFirstName)}
    </p>
  );
}

/** `showDeposit`: only the desktop design has that row */
export function VisitRows({ booking, showDeposit = false, className }: { booking: CalendarBooking; showDeposit?: boolean; className?: string }) {
  const span = bookingSpan(booking);
  return (
    <dl className={cn('font-body shrink-0 overflow-hidden border border-[#dce2eb]', className)}>
      <Row term={copy.when} value={copy.whenValue(formatDay(span.key), formatHourRange(span.start, span.end, 'to'))} />
      <Row term={copy.with} value={booking.staffName} />
      {booking.customerPhone && <Row term={copy.phone} value={formatPhoneForDisplay(booking.customerPhone)} />}
      {showDeposit && Boolean(booking.depositPaid) && <Row term={copy.deposit} value={copy.depositPaid(formatNaira(booking.depositPaid!))} />}
      {booking.bookedVia && <Row term={copy.booked} value={copy.bookedVia[booking.bookedVia]} />}
    </dl>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#dce2eb] px-3.5 py-3 last:border-b-0">
      <dt className="shrink-0 text-[#4c5b73]">{term}</dt>
      <dd className="text-right font-semibold text-[#070b19]">{value}</dd>
    </div>
  );
}

export function MessageLink({ booking, className }: { booking: CalendarBooking; className?: string }) {
  if (!booking.customerPhone) return null;
  return (
    <a
      href={whatsAppLink(booking.customerPhone)}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'flex items-center gap-2 text-[14px] font-semibold text-[#007782] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007782] focus-visible:ring-offset-2',
        className,
      )}
    >
      <ButtonIcon name="arrow-right-link" />
      {copy.message(booking.customerFirstName)}
    </a>
  );
}

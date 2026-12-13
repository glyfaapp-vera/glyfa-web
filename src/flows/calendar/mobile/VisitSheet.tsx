import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { calendarCopy } from '@/data/calendarCopy';
import { bookingSpan } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { formatPhoneForDisplay } from '@/lib/phone';
import type { CalendarBooking } from '@/services/availabilityTypes';
import { formatDay } from '../calendarRules';
import { formatHour, formatHourRange, whatsAppLink } from './mobileCalendarRules';

const copy = calendarCopy.mobile.sheet;

interface VisitSheetProps {
  /** null = closed */
  booking: CalendarBooking | null;
  onClose: () => void;
}

// M-14.2. a bottom sheet over the calendar, native <dialog> for focus and Escape
export function VisitSheet({ booking, onClose }: VisitSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdrop = useRef(false);
  const titleId = useId();
  // keep the last visit on screen while the sheet closes
  const [shown, setShown] = useState<CalendarBooking | null>(booking);
  if (booking && booking !== shown) setShown(booking);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (booking && !dialog.open) dialog.showModal();
    if (!booking && dialog.open) dialog.close();
  }, [booking]);

  const span = shown ? bookingSpan(shown) : null;
  const waiting = shown?.status === 'pending';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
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
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[24px] border-0 bg-white p-0 backdrop:bg-[#0a0d1a]/45 motion-safe:animate-sheet motion-safe:backdrop:animate-backdrop-in"
    >
      {shown && span && (
        <div className="flex flex-col gap-3.5 px-5 pb-[34px] pt-3">
          <button type="button" onClick={onClose} aria-label={copy.close} className="mx-auto block h-1 w-10 rounded-[2px] bg-[#dce2eb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-4" />

          <div className="flex flex-col gap-0.5">
            <h2 id={titleId} className="font-head text-[20px] font-semibold text-[#070b19]">
              {copy.title(formatHour(span.start), shown.customerFirstName)}
            </h2>
            <p className="font-body text-[14px] text-[#4c5b73]">{copy.what(shown.service, shown.staffName)}</p>
          </div>

          <p
            className={cn(
              'font-body self-start rounded-full px-3 py-[5px] text-[12px] font-semibold',
              waiting ? 'border border-dashed border-[#b8a800] bg-[#fffee5] text-[#6b6200]' : 'bg-[#e0f8fd] text-[#00738c]',
            )}
          >
            {waiting ? copy.waitingFor(shown.customerFirstName) : copy.confirmedBy(shown.customerFirstName)}
          </p>

          <dl className="font-body overflow-hidden rounded-[14px] border border-[#dce2eb] text-[13px]">
            <Row term={copy.when} value={copy.whenValue(formatDay(span.key), formatHourRange(span.start, span.end, 'to'))} />
            <Row term={copy.with} value={shown.staffName} />
            {shown.customerPhone && <Row term={copy.phone} value={formatPhoneForDisplay(shown.customerPhone)} />}
            {shown.bookedVia && <Row term={copy.booked} value={copy.bookedVia[shown.bookedVia]} />}
          </dl>

          {/* DESIGN-PENDING: moving a visit has no screens yet */}
          <Button variant="outline" fullWidth className="h-[50px] text-[14px]">
            <ButtonIcon name="calendar" />
            {copy.move}
          </Button>

          {shown.customerPhone && (
            <a
              href={whatsAppLink(shown.customerPhone)}
              target="_blank"
              rel="noreferrer"
              className="font-head flex h-10 items-center justify-center gap-2 rounded-[10px] text-[14px] font-semibold text-[#007782] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007782] focus-visible:ring-offset-2"
            >
              <ButtonIcon name="arrow-right-link" />
              {copy.message(shown.customerFirstName)}
            </a>
          )}
        </div>
      )}
    </dialog>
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

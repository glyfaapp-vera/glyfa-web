import { useId } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { calendarCopy } from '@/data/calendarCopy';
import { bookingSpan } from '@/lib/availability';
import type { CalendarBooking } from '@/services/availabilityTypes';
import { MessageLink, VisitDialog, VisitRows, VisitStatus } from '../VisitDialog';
import { formatHour } from '../visitRules';

const copy = calendarCopy.visitCalendar.sheet;

// M-14.2 on phones: a bottom sheet over the calendar
export function VisitSheet({ booking, onClose }: { booking: CalendarBooking | null; onClose: () => void }) {
  const titleId = useId();
  return (
    <VisitDialog
      booking={booking}
      onClose={onClose}
      labelledBy={titleId}
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[24px] backdrop:bg-[#0a0d1a]/45 motion-safe:animate-sheet"
    >
      {(visit) => (
        <div className="flex flex-col gap-3.5 px-5 pb-[34px] pt-3">
          <button type="button" onClick={onClose} aria-label={copy.close} className="mx-auto block h-1 w-10 rounded-[2px] bg-[#dce2eb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-4" />

          <div className="flex flex-col gap-0.5">
            <h2 id={titleId} className="font-head text-[20px] font-semibold text-[#070b19]">
              {copy.title(formatHour(bookingSpan(visit).start), visit.customerFirstName)}
            </h2>
            <p className="font-body text-[14px] text-[#4c5b73]">{copy.what(visit.service, visit.staffName)}</p>
          </div>

          <VisitStatus booking={visit} className="py-[5px] text-[12px]" />
          <VisitRows booking={visit} className="rounded-[14px] bg-[#f7f9fc] text-[13px]" />

          {/* DESIGN-PENDING: moving a visit has no screens yet */}
          <Button variant="outline" fullWidth className="h-[50px] text-[14px]">
            <ButtonIcon name="calendar" />
            {copy.move}
          </Button>

          <MessageLink booking={visit} className="font-head h-10 justify-center rounded-[10px]" />
        </div>
      )}
    </VisitDialog>
  );
}

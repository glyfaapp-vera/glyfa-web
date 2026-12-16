import { useId } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { calendarCopy } from '@/data/calendarCopy';
import type { CalendarBooking } from '@/services/availabilityTypes';
import { RoundButton } from '../CalendarControls';
import { MessageLink, VisitDialog, VisitRows, VisitStatus } from '../VisitDialog';
import arrowRight from '@/assets/icons/arrow-right.svg';
import share from '@/assets/icons/share.svg';

const copy = calendarCopy.visitCalendar.sheet;

// M-14.2 on desktop: a side panel over the calendar
export function VisitDrawer({ booking, onClose }: { booking: CalendarBooking | null; onClose: () => void }) {
  const titleId = useId();
  return (
    <VisitDialog
      booking={booking}
      onClose={onClose}
      labelledBy={titleId}
      className="my-0 ml-auto mr-0 h-dvh max-h-none w-[440px] max-w-full shadow-[0_0_40px_rgba(5,13,31,0.18)] backdrop:bg-[#0a0d1a]/30 motion-safe:animate-drawer"
    >
      {(visit) => (
        <div className="flex min-h-full flex-col gap-[18px] px-7 py-8">
          <div className="flex items-center justify-between">
            <p className="font-body text-[14px] font-semibold text-[#4c5b73]">{copy.heading}</p>
            <RoundButton icon={arrowRight} label={copy.close} onClick={onClose} />
          </div>
          <h2 id={titleId} className="font-head text-[28px] font-semibold leading-[1.5] text-[#070b19]">
            {copy.serviceFor(visit.service, visit.customerFirstName)}
          </h2>
          <VisitStatus booking={visit} className="py-[5px] text-[13px] leading-4" />
          <VisitRows booking={visit} showDeposit className="rounded-[16px] text-[14px] leading-[17px] [&>div]:px-4 [&>div]:py-3.5" />
          <div className="flex items-center gap-2.5">
            {/* DESIGN-PENDING: moving and sharing a visit have no screens yet */}
            <Button variant="outline" className="h-[43px] flex-1 lg:h-[43px]">
              <ButtonIcon name="calendar" />
              {copy.move}
            </Button>
            <RoundButton icon={share} label={copy.share} className="h-11 w-11" />
          </div>
          <MessageLink booking={visit} className="self-start" />
        </div>
      )}
    </VisitDialog>
  );
}

import { useId, useState } from 'react';
import type { CalendarBooking } from '@/services/availabilityTypes';
import { VisitView, type VisitViewName } from '../../visit/VisitView';
import { VisitDialog } from '../VisitDialog';

// M-14.2 / M-18 / M-19 on desktop: the visit in a side panel over the calendar
export function VisitDrawer({ booking, onClose }: { booking: CalendarBooking | null; onClose: () => void }) {
  const titleId = useId();
  const [view, setView] = useState<VisitViewName>('details');
  const [openId, setOpenId] = useState<string | null>(null);
  // a different visit starts on its details
  if (booking && booking.id !== openId) {
    setOpenId(booking.id);
    setView('details');
  }
  return (
    <VisitDialog
      booking={booking}
      onClose={onClose}
      labelledBy={titleId}
      className="my-0 mr-0 ml-auto h-dvh max-h-none w-[460px] max-w-full shadow-[0_0_40px_rgba(5,13,31,0.18)] backdrop:bg-[#0a0d1a]/30 motion-safe:animate-drawer"
    >
      {(visit) => (
        <div id={titleId} className="h-full">
          <VisitView key={visit.id} id={visit.id} view={view} layout="drawer" go={(next) => setView(next)} onClose={onClose} />
        </div>
      )}
    </VisitDialog>
  );
}

import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { useToast } from '@/components/ui/Toast';
import { staffBookingCopy } from '@/data/staffBookingCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import type { BookingDetail, BookingMark } from '@/services/bookingApi';
import type { HomeBooking } from '@/services/homeTypes';
import { wideHeadingClass } from '../hours/HoursParts';
import { Padlock } from '../shared/OwnerOnlyNotice';
import { BookingGroups } from './BookingGroups';
import { NoShowDialog } from './NoShowDialog';
import { markedText, useMarking } from './useMarking';
import { SavedNote } from './VisitParts';
import lock from '@/assets/icons/lock.svg';

const copy = staffBookingCopy.home;

/** passed back from the visit page after Mark done */
export interface StaffHomeState {
  marked?: BookingDetail;
}

// M-33.1, 33.4 and 33.8
export function StaffHome({ bookings }: { bookings: HomeBooking[] }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { business } = useAppData();
  const { ownerName } = business;
  const { busyId, mark, undo } = useMarking();
  const [asking, setAsking] = useState<HomeBooking | null>(null);
  const state = useLocation().state as StaffHomeState | null;
  const [marked, setMarked] = useState<BookingDetail | null>(state?.marked ?? null);

  async function onMark(booking: HomeBooking, next: BookingMark) {
    if (next === 'no-show' && !asking) {
      setAsking(booking);
      return;
    }
    const saved = await mark(booking.id, next);
    setAsking(null);
    if (!saved) return;
    // phones say it above the list, like the design
    if (next === 'done' && !desktop) {
      setMarked(saved);
      window.scrollTo({ top: 0 });
      return;
    }
    setMarked(null);
    toast({ title: markedText(saved, ownerName), topic: `visit-${saved.id}`, action: { label: staffBookingCopy.marked.undo, onClick: () => void undo(saved.id) } });
  }

  // not after it was taken back
  const showMarked = marked && !desktop && bookings.some((booking) => booking.id === marked.id && booking.marks?.doneAt);
  const ask = (
    <>
      <ButtonIcon name="edit" />
      {copy.ask(ownerName)}
    </>
  );
  const askOwner = () => navigate('/app/ask-owner');

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <div className="mb-3.5 flex items-center justify-between gap-4 lg:mb-[18px]">
        <AuthHeading title={copy.title(business.viewer.displayName)} description={copy.description} className={wideHeadingClass} />
        <Button variant="outline" className="hidden shrink-0 lg:inline-flex lg:h-[42px]" onClick={askOwner}>
          {ask}
        </Button>
      </div>
      {showMarked && <SavedNote className="mb-3.5">{markedText(marked, ownerName)}</SavedNote>}
      <div className="grid items-start gap-3.5 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {bookings.length > 0 ? (
          <div className="min-w-0 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-5">
            <BookingGroups bookings={bookings} busyId={busyId} onMark={(booking, next) => void onMark(booking, next)} />
          </div>
        ) : (
          <Empty />
        )}
        <Button variant="outline" fullWidth className="lg:hidden" onClick={askOwner}>
          {ask}
        </Button>
        {/* phones only show what's locked when there's nothing else to show */}
        <LockedCard ownerName={ownerName} className={bookings.length > 0 ? 'max-lg:hidden' : undefined} />
      </div>
      {asking && <NoShowDialog booking={asking} ownerName={ownerName} saving={busyId !== null} onConfirm={() => void onMark(asking, 'no-show')} onClose={() => setAsking(null)} />}
    </div>
  );
}

function Empty() {
  return (
    <div className="font-body rounded-[16px] border border-[#dce2eb] bg-white px-4 py-4 lg:rounded-[20px] lg:px-12 lg:py-12 lg:text-center">
      <div className="hidden lg:block">
        {/* TODO(design): the illustration is still a placeholder */}
        <Padlock />
      </div>
      <p className="lg:font-head text-[15px] font-semibold leading-[18px] text-[#070b19] lg:text-[22px] lg:leading-[1.5]">{copy.empty}</p>
      <p className="mt-1 text-[13px] leading-4 text-[#4c5b73] lg:mt-3.5 lg:text-[14px] lg:leading-[17px]">{copy.emptyBody}</p>
    </div>
  );
}

export function LockedRows({ className }: { className?: string }) {
  return (
    <ul className={cn('flex flex-col gap-3.5', className)}>
      {copy.locked.map((title) => (
        <LockedRow key={title}>{title}</LockedRow>
      ))}
    </ul>
  );
}

function LockedRow({ children }: { children: ReactNode }) {
  return (
    <li className="font-body flex min-h-[58px] items-center gap-3 rounded-[14px] border border-[#dce2eb] bg-white px-3.5 py-3">
      <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{children}</p>
        <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{copy.ownerOnly}</p>
      </div>
      <span className="rounded-full bg-[#f6ff99] px-2.5 py-1 text-[12px] font-semibold leading-[15px] text-[#070b19] lg:hidden">{copy.lockedTag}</span>
    </li>
  );
}

function LockedCard({ ownerName, className }: { ownerName: string; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-3.5 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-5', className)}>
      <h2 className="font-head text-[16px] font-semibold leading-6 text-[#070b19]">{copy.lockedTitle}</h2>
      <LockedRows />
      <p className="font-body text-[13px] leading-4 text-[#4c5b73] lg:text-[12px] lg:leading-[15px]">{copy.signIn(ownerName)}</p>
    </section>
  );
}

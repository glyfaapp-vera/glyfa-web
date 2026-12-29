import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { customerVisitCopy as copy } from '@/data/customerVisitCopy';
import { cn } from '@/lib/cn';
import { AuthApiError } from '@/services/authTypes';
import { customerVisitApi, type CustomerVisit } from '@/services/customerVisitApi';
import { DesktopTopBar, PhoneHeader } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { ChangeView, ConfirmView, ContactView, DoneView, ManageView, WrongView } from './CustomerVisitViews';
import { RebookView } from './RebookView';
import { BookedTicket } from '../customerBooking/BookedStep';
import { rebookCopy } from '@/data/waitlistCopy';
import type { ConfirmedBooking } from '@/services/customerBookingTypes';

const VIEWS = ['change', 'wrong', 'contact', 'again'] as const;
export type CustomerVisitView = (typeof VIEWS)[number] | undefined;

// /visit/:token/:view? — the customer's own booking from their WhatsApp link (C-10, C-12). no sign-in
export function CustomerVisitPage() {
  const { token = '', view } = useParams();
  const navigate = useNavigate();
  const [visit, setVisit] = useState<CustomerVisit | null>(null);
  const [failed, setFailed] = useState<'failed' | 'not-found' | null>(null);
  const [rebooked, setRebooked] = useState<ConfirmedBooking | null>(null);
  const timing = useSkeletonTiming(!visit && !failed);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setVisit(await customerVisitApi.getVisit(token));
    } catch (error) {
      setFailed(error instanceof AuthApiError && error.code === 'not-found' ? 'not-found' : 'failed');
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  if (view !== undefined && !(VIEWS as readonly string[]).includes(view)) return <Navigate to={`/visit/${token}`} replace />;

  const base = `/visit/${token}`;
  const go = (next: CustomerVisitView, replace = false) => navigate(next ? `${base}/${next}` : base, { replace });

  if (failed === 'not-found') {
    return (
      <Frame>
        <div className="font-body flex flex-col gap-2 pt-10 text-center">
          <h1 className="font-head text-[24px] font-semibold text-[#070b19]">{copy.notFound}</h1>
          <p className="text-[14px] text-[#666666]">{copy.notFoundLine}</p>
        </div>
      </Frame>
    );
  }
  if (failed) {
    return (
      <Frame>
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => void load()} />
      </Frame>
    );
  }
  if (!visit) return <Frame>{timing.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />}</Frame>;

  // the view has to suit where the booking is: a link to "change" after it's cancelled shows the booking
  const status = visit.status;
  let content: ReactNode;
  // C-14.2: the ticket, on the grey page like a first booking's
  if (view === 'again' && rebooked) {
    return (
      <div className="min-h-dvh bg-[#f4f5f7]">
        <DesktopTopBar business={visit.business} />
        <BookedTicket business={visit.business} booking={rebooked} memberName={rebooked.memberName} title={rebookCopy.bookedTitle(visit.customerFirstName)} line={rebookCopy.bookedLine} lineDesktop={rebookCopy.bookedLine} />
      </div>
    );
  }
  if (view === 'again' && status !== 'cancelled') {
    content = <RebookView visit={visit} onBooked={setRebooked} />;
  } else if (view === 'contact') {
    // X-05.1, from the link in their messages: whatever state the booking is in
    content = <ContactView visit={visit} onSaved={() => go(undefined, true)} />;
  } else if (view === 'change' && status === 'booked' && visit.freeUntil) {
    content = (
      <ChangeView
        visit={visit}
        onMoved={(next) => {
          setVisit(next);
          go(undefined, true);
        }}
      />
    );
  } else if (view === 'wrong' && status === 'to-confirm') {
    content = (
      <WrongView
        visit={visit}
        onSent={(next) => {
          setVisit(next);
          go(undefined, true);
        }}
      />
    );
  } else if (status === 'to-confirm') {
    content = <ConfirmView visit={visit} onChange={setVisit} onWrong={() => go('wrong')} />;
  } else if (status === 'booked') {
    content = <ManageView visit={visit} onChange={setVisit} onChangeTime={() => go('change')} />;
  } else {
    content = <DoneView visit={visit} />;
  }

  const onBack = view ? () => go(undefined) : undefined;
  return (
    <Frame business={visit.business} onBack={onBack} grey={!view}>
      <div key={`${status}-${view ?? ''}`} className="motion-safe:animate-step">
        {content}
      </div>
    </Frame>
  );
}

/** the business across the top, then a card on desktop (C-10.1 desktop) */
export function Frame({ business, onBack, grey = false, children }: { business?: CustomerVisit['business']; onBack?: () => void; grey?: boolean; children: ReactNode }) {
  return (
    <div className={cn('min-h-dvh bg-white lg:bg-[#f4f5f7]', grey && 'lg:bg-[#f4f5f7]')}>
      {business && <DesktopTopBar business={business} />}
      {business && <PhoneHeader business={business} onBack={onBack} />}
      <main className="mx-auto w-full max-w-[560px] px-5 pt-4 pb-[calc(8rem+env(safe-area-inset-bottom))] lg:max-w-[600px] lg:px-0 lg:pt-[60px] lg:pb-16">
        <div className="lg:rounded-[28px] lg:bg-white lg:p-8 lg:shadow-[0_8px_24px_rgba(0,26,51,0.06)]">{children}</div>
      </main>
    </div>
  );
}

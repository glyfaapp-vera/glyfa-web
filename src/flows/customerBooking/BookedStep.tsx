import { useState } from 'react';
import { Link } from 'react-router';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { downloadIcs } from '@/lib/ics';
import { formatDayKey, formatLagosDayTime, formatLagosTime, lagosDateKey } from '@/lib/lagosTime';
import type { BookingBusiness, ConfirmedBooking } from '@/services/customerBookingTypes';
import { cn } from '@/lib/cn';
import { canOpenVisits } from '@/services/customerVisitApi';
import { formatNaira } from '../services/serviceRules';
import { useBooking, useChosenService } from './bookingDraft';
import { useProviders } from './useBookingData';
import { firstName } from './bookingRules';
import { bookingLightButton, BusinessLogo, Icon, InfoNote } from './BookingParts';
import calendarAdd from '@/assets/icons/solar-calendar-add.svg';
import share from '@/assets/icons/solar-share.svg';
import bookedTick from '@/assets/illustrations/booked.svg';

const booked = copy.booked;

// C.9 / C.4 desktop: the booking as a ticket, with the code to show when they arrive
export function BookedStep({ booking }: { booking: ConfirmedBooking }) {
  const { business, draft } = useBooking();
  const providers = useProviders(useChosenService()?.id ?? '');
  const memberName =
    booking.memberName || (providers.state.status === 'ready' ? (providers.state.data.find((person) => person.id === booking.memberId)?.name ?? '') : '');
  return <BookedTicket business={business} booking={booking} memberName={memberName} title={booked.title(firstName(draft.sent?.name ?? draft.name))} line={booked.line} lineDesktop={booked.lineDesktop} />;
}

/** the ticket page, for a first booking (C-07) and booking the same again (C-14.2) */
export function BookedTicket({ business, booking, memberName, title, line, lineDesktop }: { business: BookingBusiness; booking: ConfirmedBooking; memberName: string; title: string; line: string; lineDesktop: string }) {
  const toast = useToast();
  // confetti once, not again on a refresh of the same page
  const [celebrate] = useState(() => {
    try {
      const key = `glyfa.booked.${booking.code}`;
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
      return true;
    } catch {
      return true;
    }
  });
  const place = booking.address ?? business.area ?? '';
  // X-05.1 on the booking's own page, when there's a key to it
  const reachLink =
    canOpenVisits && booking.visitToken ? (
      <Link
        to={`/visit/${encodeURIComponent(booking.visitToken)}/contact`}
        className="font-body rounded text-[14px] font-semibold text-[#070b19] hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none"
      >
        {booked.reachYou}
      </Link>
    ) : null;
  const paidLine = booking.depositPaid > 0 ? booked.paid(formatNaira(booking.depositPaid)) : copy.summary.payLater;
  const when = formatLagosDayTime(booking.startsAt);

  function addToCalendar() {
    downloadIcs(
      { uid: `${booking.code}@glyfa`, title: `${booking.serviceName} · ${business.name}`, location: [business.name, place].filter(Boolean).join(', '), startsAt: booking.startsAt, endsAt: booking.endsAt },
      `${booking.code}.ics`,
    );
  }

  async function shareIt() {
    const text = booked.shareText(booking.serviceName, when, business.name);
    if (navigator.share) {
      try {
        await navigator.share({ title: business.name, text });
      } catch {
        // closed the share sheet
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} (${booking.code})`);
      toast({ tone: 'success', title: booked.copied });
    } catch {
      // no clipboard: nothing else to offer
    }
  }

  return (
    <main className="relative mx-auto flex w-full max-w-[520px] flex-col items-center gap-5 px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] lg:pt-[72px]">
      {celebrate && <ConfettiCannon fireOnMount />}
      <img src={bookedTick} alt="" className="h-24 w-[120px]" />
      <div className="text-center">
        <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none lg:text-[30px] lg:leading-[38px]">
          {title}
        </h1>
        <p className="font-body mt-1.5 text-[14px] text-[#666666] lg:mt-6 lg:text-[15px]">
          <span className="lg:hidden">{line}</span>
          <span className="hidden lg:inline">{lineDesktop}</span>
        </p>
      </div>

      <section aria-label={booked.code} className="font-body w-full overflow-hidden rounded-[24px] bg-white shadow-[0_8px_24px_rgba(0,26,51,0.08)]">
        <div className="flex items-center gap-3 px-5 py-[18px]">
          <BusinessLogo business={business} className="h-10 w-10" textClass="text-[16px]" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-[#070b19]">{business.name}</p>
            {place && <p className="mt-0.5 truncate text-[13px] text-[#666666]">{place}</p>}
          </div>
        </div>
        {/* the ticket's tear line */}
        <div aria-hidden="true" className="relative h-5">
          <span className="absolute top-0 -left-2.5 h-5 w-5 rounded-full bg-[#f4f5f7]" />
          <span className="absolute top-1/2 right-5 left-5 border-t-[1.5px] border-dashed border-[#e2e4e9]" />
          <span className="absolute top-0 -right-2.5 h-5 w-5 rounded-full bg-[#f4f5f7]" />
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-4 px-5 py-[18px]">
          <Cell label={booked.date} value={formatDayKey(lagosDateKey(booking.startsAt))} />
          <Cell label={booked.time} value={formatLagosTime(booking.startsAt)} />
          <Cell label={booked.service} value={booking.serviceName} />
          <Cell label={booked.with} value={memberName || '—'} />
        </dl>
        {/* a long code pushes the price under it on narrow phones */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-[#faffcc] px-5 py-3.5">
          <div className="flex-1">
            <p className="text-[12px] font-medium text-[#666666]">{booked.code}</p>
            {/* the design's codes are short (GLY-4821); the backend's are 20 characters, so those step down a size to stay on one line */}
            <p className={cn('font-head mt-0.5 font-semibold whitespace-nowrap text-[#070b19]', booking.code.length > 10 ? 'text-[16px]' : 'text-[18px] tracking-[0.02em]')}>{booking.code}</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-[16px] font-semibold text-[#070b19]">{formatNaira(booking.price)}</p>
            <p className="mt-0.5 text-[12px] text-[#666666] italic">{paidLine}</p>
          </div>
        </div>
      </section>

      <div className="grid w-full grid-cols-2 gap-2.5">
        <Button variant="outline" className={bookingLightButton} onClick={addToCalendar}>
          <Icon src={calendarAdd} />
          {booked.addToCalendar}
        </Button>
        <Button variant="outline" className={bookingLightButton} onClick={() => void shareIt()}>
          <Icon src={share} />
          {booked.share}
        </Button>
      </div>
      <div className="w-full lg:hidden">
        <p className="font-body text-center text-[14px] font-semibold text-[#070b19]">{booked.changeTitle}</p>
        {reachLink && <div className="mt-5 text-center">{reachLink}</div>}
        <InfoNote className="mt-5">{booked.changeBody}</InfoNote>
      </div>
      {reachLink && <div className="hidden text-center lg:block">{reachLink}</div>}
      <InfoNote className="hidden w-full lg:flex">{booked.changeBodyDesktop}</InfoNote>
    </main>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-medium text-[#666666]">{label}</dt>
      <dd className="mt-[3px] truncate text-[16px] font-semibold text-[#070b19]">{value}</dd>
    </div>
  );
}

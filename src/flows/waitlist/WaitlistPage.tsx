import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { waitlistCopy as copy } from '@/data/waitlistCopy';
import { cn } from '@/lib/cn';
import { formatDayKey, formatLagosDayTime, formatLagosTime } from '@/lib/lagosTime';
import { formatCountdown } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookingBusiness } from '@/services/customerBookingTypes';
import { waitlistApi, type OfferLink, type WaitlistEntry } from '@/services/waitlistApi';
import { DRAFT_KEY, emptyDraft, type BookingDraft } from '../customerBooking/bookingDraft';
import { lagosDateKey } from '@/lib/lagosTime';
import { BookedTicket } from '../customerBooking/BookedStep';
import { DarkButton, DesktopTopBar, Icon, InfoNote } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { Frame } from '../customerVisit/CustomerVisitPage';
import { formatNaira } from '../services/serviceRules';
import bell from '@/assets/icons/solar-bell.svg';
import calendar from '@/assets/icons/solar-calendar.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';

const STEP_ICONS = [bell, clock, calendar];

/** a time they took that still needs a deposit: the booking steps carry on with it */
function handOver(entry: WaitlistEntry): { draft: BookingDraft; checkoutUrl: string | null } | null {
  const next = entry.continueWith;
  if (!next || !entry.offer || !entry.serviceId) return null;
  const draft: BookingDraft = {
    ...emptyDraft(entry.businessSlug),
    serviceId: entry.serviceId,
    memberId: entry.memberId ?? null,
    date: lagosDateKey(entry.offer.startsAt),
    startsAt: entry.offer.startsAt,
    name: entry.customerFirstName,
    attempt: next.attempt,
    next: next.step,
  };
  return { draft, checkoutUrl: next.step.kind === 'payment-required' ? next.step.checkoutUrl : null };
}

// /waitlist/:entryId — the customer's place in line (M-21.2), or the time held for them (M-21.3). no sign-in.
// the offer message opens /b/:slug/waitlist-offer?entryId=…&token=…, with the one-use token for the offer
export function WaitlistPage() {
  const params = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const entryId = params.entryId ?? search.get('entryId') ?? '';
  const token = search.get('token');
  const offerSlug = params.slug;
  const link = useMemo<OfferLink | undefined>(() => (offerSlug && token ? { slug: offerSlug, token } : undefined), [offerSlug, token]);
  const toast = useToast();
  // straight after the code (M-21.1b), the join answer says where they stand
  const joined = (useLocation().state as { entry?: WaitlistEntry } | null)?.entry;
  const fresh = joined?.id === entryId ? joined : null;
  const [entry, setEntry] = useState<WaitlistEntry | null>(fresh);
  const [business, setBusiness] = useState<BookingBusiness | null>(null);
  const [failed, setFailed] = useState<'failed' | 'not-found' | null>(null);
  const [busy, setBusy] = useState<'take' | 'skip' | 'leave' | null>(null);
  const timing = useSkeletonTiming(!entry && !failed);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setEntry(await waitlistApi.getEntry(entryId, link));
    } catch (error) {
      setFailed(error instanceof AuthApiError && error.code === 'not-found' ? 'not-found' : 'failed');
    }
  }, [entryId, link]);

  // TODO(backend): a place in line can't be read again yet, so the join answer is all there is
  const readAgain = waitlistApi.support.readEntry;
  useEffect(() => {
    if (fresh && !readAgain && !link) return;
    void load();
  }, [load, fresh, readAgain, link]);

  // the business for the header, once
  const slug = entry?.businessSlug;
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    customerBookingApi.getBusiness(slug).then(
      (found) => !cancelled && setBusiness(found),
      () => !cancelled && setFailed('failed'),
    );
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // waiting: look again now and then, so a freed time shows without a reload
  const status = entry?.status;
  useEffect(() => {
    if (status !== 'waiting' || !readAgain) return;
    const timer = window.setInterval(() => void waitlistApi.getEntry(entryId).then(setEntry, () => undefined), 20_000);
    return () => window.clearInterval(timer);
  }, [status, entryId, readAgain]);

  async function act(kind: 'take' | 'skip' | 'leave') {
    setBusy(kind);
    try {
      if (kind === 'skip') {
        const next = await waitlistApi.skip(entryId, link);
        setEntry((current) => (current ? { ...current, ...next } : current));
        toast({ tone: 'success', title: copy.skipped });
      } else {
        const next = await (kind === 'take' ? waitlistApi.take(entryId, link) : waitlistApi.leave(entryId));
        const carryOn = handOver(next);
        if (carryOn) {
          window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(carryOn.draft));
          if (carryOn.checkoutUrl) window.location.assign(carryOn.checkoutUrl);
          else navigate(`/book/${encodeURIComponent(next.businessSlug)}/deposit`);
          return;
        }
        setEntry(next);
      }
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'conflict') {
        toast({ tone: 'error', title: copy.gone });
        void load();
      } else {
        toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      }
    }
    setBusy(null);
  }

  if (failed === 'not-found') {
    return (
      <Frame>
        <h1 className="font-head pt-10 text-center text-[24px] font-semibold text-[#070b19]">{copy.notFound}</h1>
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
  if (!entry || !business) return <Frame>{timing.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />}</Frame>;

  if (entry.status === 'booked' && entry.booking) {
    return (
      <div className="min-h-dvh bg-[#f4f5f7]">
        <DesktopTopBar business={business} />
        <BookedTicket business={business} booking={entry.booking} memberName={entry.booking.memberName} title={copy.bookedTitle(entry.customerFirstName)} line={copy.bookedLine} lineDesktop={copy.bookedLine} />
      </div>
    );
  }

  return (
    <Frame business={business} grey>
      <div key={entry.status} className="font-body flex flex-col gap-5 motion-safe:animate-step">
        {entry.status === 'offered' && entry.offer ? (
          <Offer entry={entry} busy={busy} onTake={() => void act('take')} onSkip={() => void act('skip')} onExpired={() => void load()} />
        ) : entry.status === 'left' ? (
          <>
            <Heading title={copy.left} line={copy.leftLine} />
            <Link to={`/book/${entry.businessSlug}`} className="inline-flex h-[46px] items-center justify-center rounded-[16px] bg-[#070b19] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2233] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none">
              {copy.bookAnother}
            </Link>
          </>
        ) : (
          <InLine entry={entry} leaving={busy === 'leave'} onLeave={() => void act('leave')} />
        )}
      </div>
    </Frame>
  );
}

function Heading({ title, line }: { title: string; line: string }) {
  return (
    <div>
      <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
        {title}
      </h1>
      <p className="mt-1.5 text-[14px] leading-5 text-[#666666]">{line}</p>
    </div>
  );
}

function Rings() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute -top-[120px] -right-[90px] h-[260px] w-[260px] lg:right-auto lg:left-1/2 lg:-ml-[130px] lg:-top-[90px]">
      {[94, 66, 38, 10].map((inset) => (
        <span key={inset} className="absolute rounded-full border-[1.5px] border-white/[0.07]" style={{ inset }} />
      ))}
    </span>
  );
}

// M-21.2
function InLine({ entry, leaving, onLeave }: { entry: WaitlistEntry; leaving: boolean; onLeave: () => void }) {
  return (
    <>
      <Heading title={copy.onList} line={copy.onListLine} />
      {entry.position > 0 && (
      <section className="relative flex flex-col items-center gap-1.5 overflow-hidden rounded-[28px] bg-[#070b19] px-6 py-5 text-center">
        <Rings />
        <p className="relative text-[13px] font-medium text-[#ccd1db]">{copy.place}</p>
        <p className="font-head relative text-[56px] leading-[84px] font-semibold text-[#eeff00] motion-safe:animate-[popScale_500ms_cubic-bezier(0.34,1.56,0.64,1)]">#{entry.position}</p>
        <p className="relative text-[13px] text-[#ccd1db]">{copy.forDay(formatDayKey(entry.date), copy.partsText(entry.parts))}</p>
      </section>
      )}
      <ol className="flex flex-col gap-3.5 rounded-[24px] bg-white p-[18px] shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        {copy.steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full', index === 0 ? 'bg-[#eeff00]' : 'bg-[#f4f5f7]')}>
              <Icon src={STEP_ICONS[index]!} className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-[14px] font-semibold text-[#070b19]">{step.title}</span>
              <span className="mt-0.5 block text-[13px] text-[#666666]">{step.line}</span>
            </span>
          </li>
        ))}
      </ol>
      {waitlistApi.support.leave && (
        <Button variant="outline" loading={leaving} className="h-10 self-center rounded-[12px] border-0 bg-transparent px-3 text-[14px] font-semibold text-[#666666] lg:h-10 lg:text-[14px]" onClick={onLeave}>
          {copy.leave}
        </Button>
      )}
    </>
  );
}

/** seconds until the hold ends, ticking */
const secondsUntil = (iso: string) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 1000));

function useSecondsLeft(until: string) {
  const [seconds, setSeconds] = useState(() => secondsUntil(until));
  useEffect(() => {
    setSeconds(secondsUntil(until));
    const timer = window.setInterval(() => setSeconds(secondsUntil(until)), 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  return seconds;
}

// M-21.3
function Offer({ entry, busy, onTake, onSkip, onExpired }: { entry: WaitlistEntry; busy: 'take' | 'skip' | 'leave' | null; onTake: () => void; onSkip: () => void; onExpired: () => void }) {
  const offer = entry.offer!;
  const seconds = useSecondsLeft(offer.expiresAt);
  const urgent = seconds <= 120;
  const expired = seconds === 0;
  const expiredRef = useRef(onExpired);
  useEffect(() => {
    expiredRef.current = onExpired;
  });
  useEffect(() => {
    if (expired) expiredRef.current();
  }, [expired]);
  return (
    <>
      <ConfettiCannon fireOnMount />
      <Heading title={copy.goodNews(entry.customerFirstName)} line={copy.opened} />
      <section className="flex flex-col gap-1 rounded-[24px] bg-[#070b19] p-5 text-white">
        <p className="text-[13px] font-medium text-[#ccd1db]">{copy.aTimeOpened}</p>
        <p className="font-head text-[24px] leading-[36px] font-semibold">{formatLagosDayTime(offer.startsAt)}</p>
        <p className="text-[13px] text-[#ccd1db]">{copy.openedLine(entry.service, offer.memberName, formatLagosTime(offer.endsAt), formatNaira(offer.price))}</p>
      </section>
      <div className={cn('flex items-center gap-3 rounded-[20px] px-4 py-3.5 transition-colors duration-500', urgent ? 'bg-[#fceded]' : 'bg-[#faffcc]')}>
        <Icon src={clock} className="h-[22px] w-[22px]" />
        <div>
          <p className="text-[13px] font-medium text-[#666666]">{copy.held}</p>
          <p className={cn('font-head text-[20px] leading-[30px] font-semibold tabular-nums', urgent ? 'text-[#d63030]' : 'text-[#070b19]')} aria-live="off">
            {copy.timeLeft(formatCountdown(seconds))}
          </p>
        </div>
      </div>
      <InfoNote>{copy.heldNote}</InfoNote>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:mt-2 lg:border-0 lg:p-0">
        <div className="mx-auto flex max-w-[560px] gap-3">
          <Button variant="outline" disabled={busy !== null} loading={busy === 'skip'} className="h-[46px] rounded-[16px] border border-[#e2e4e9] px-4 whitespace-nowrap lg:h-[46px]" onClick={onSkip}>
            {copy.skip}
          </Button>
          <DarkButton className="flex-1" disabled={busy !== null || seconds === 0} loading={busy === 'take'} onClick={onTake}>
            <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
            {copy.take}
          </DarkButton>
        </div>
      </div>
    </>
  );
}

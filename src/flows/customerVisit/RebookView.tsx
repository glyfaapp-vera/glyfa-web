import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { rebookCopy as copy } from '@/data/waitlistCopy';
import { cn } from '@/lib/cn';
import { formatDayKey, formatLagosDayTime, formatLagosTime, lagosDateKey } from '@/lib/lagosTime';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import type { ConfirmedBooking } from '@/services/customerBookingTypes';
import { customerVisitApi, type CustomerVisit, type RebookOffer } from '@/services/customerVisitApi';
import { DRAFT_KEY, emptyDraft, type BookingDraft } from '../customerBooking/bookingDraft';
import { DarkButton, Icon, Radio } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import lock from '@/assets/icons/solar-lock.svg';

/** how many times show before "See more" */
const FIRST = 3;

// C-14.1: the same service with the same person, from a past visit's link. no code: the link says who they are
export function RebookView({ visit, onBooked }: { visit: CustomerVisit; onBooked: (booking: ConfirmedBooking) => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [offer, setOffer] = useState<RebookOffer | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [booking, setBooking] = useState(false);
  const timing = useSkeletonTiming(!offer && !failed);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const next = await customerVisitApi.getRebook(visit.token);
      setOffer(next);
      setPicked((current) => (current && next.times.includes(current) ? current : (next.times[0] ?? null)));
    } catch {
      setFailed(true);
    }
  }, [visit.token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function book() {
    if (!picked) return;
    setBooking(true);
    try {
      const result = await customerVisitApi.rebook(visit.token, picked);
      if (result.status === 'booked') {
        onBooked(result.booking);
        return;
      }
      // a deposit: the booking steps carry on with the time held
      const slug = visit.business.slug;
      const draft: BookingDraft = {
        ...emptyDraft(slug),
        serviceId: offer?.serviceId ?? visit.serviceId,
        memberId: offer?.staffId || null,
        date: lagosDateKey(picked),
        startsAt: picked,
        name: visit.customerFirstName,
        attempt: result.attempt,
        next: result.step,
      };
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      if (result.step.kind === 'payment-required') window.location.assign(result.step.checkoutUrl);
      else navigate(`/book/${encodeURIComponent(slug)}/deposit`);
    } catch (error) {
      const taken = error instanceof AuthApiError && error.code === 'conflict';
      toast({ tone: 'error', title: taken ? copy.taken : copy.failed, description: taken ? undefined : requestErrorMessage(error) });
      if (taken) void load();
      setBooking(false);
    }
  }

  const heading = (
    <div>
      <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
        {copy.title(visit.customerFirstName)}
      </h1>
      <p className="font-body mt-1.5 text-[14px] leading-5 text-[#666666]">{copy.line}</p>
    </div>
  );
  if (failed) {
    return (
      <div className="font-body flex flex-col gap-5">
        {heading}
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => void load()} />
      </div>
    );
  }
  if (!offer) {
    return (
      <div className="font-body flex flex-col gap-5">
        {heading}
        {timing.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />}
      </div>
    );
  }

  const what = copy.what(offer.service, offer.staffName);
  const shown = more ? offer.times : offer.times.slice(0, FIRST);
  const weeks = offer.usualGapDays ? Math.max(1, Math.round(offer.usualGapDays / 7)) : null;
  const action = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} disabled={!picked} loading={booking} onClick={() => void book()}>
      <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
      {copy.book}
    </DarkButton>
  );

  return (
    <div className="font-body flex flex-col gap-5">
      {heading}
      <div className="flex items-center gap-3.5 rounded-[22px] border-[1.5px] border-[#070b19] bg-[#faffcc] px-[18px] py-4">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eeff00] text-[17px] font-semibold text-[#070b19] ring-2 ring-white">
          {offer.staffName.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold text-[#070b19]">{what}</p>
          <p className="mt-[3px] text-[13px] text-[#666666]">{copy.meta(offer.minutes, formatNaira(offer.price))}</p>
        </div>
        <Radio on />
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13px] font-medium text-[#666666]">{copy.nextFree(offer.staffName)}</h2>
          {weeks && <span className="text-[12px] text-[#666666] italic">{copy.gap(weeks)}</span>}
        </div>
        {offer.times.length === 0 ? (
          <p className="text-[14px] text-[#666666]">{copy.none(offer.staffName)}</p>
        ) : (
          <>
            <div role="radiogroup" aria-label={copy.times} className="grid grid-cols-3 gap-2">
              {shown.map((iso, index) => {
                const on = iso === picked;
                return (
                  <button
                    key={iso}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPicked(iso)}
                    style={{ animationDelay: `${Math.max(0, index - FIRST) * 40}ms` }}
                    className={cn(
                      'flex h-[60px] flex-col items-center justify-center gap-0.5 rounded-[16px] transition-[background-color,border-color,transform] duration-200 focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100',
                      index >= FIRST && 'motion-safe:animate-step',
                      on ? 'bg-[#070b19]' : 'border border-[#e2e4e9] bg-white hover:border-[#a6abb2]',
                    )}
                  >
                    <span className={cn('text-[12px] font-medium', on ? 'text-[#ccd1db]' : 'text-[#666666]')}>{formatDayKey(lagosDateKey(iso))}</span>
                    <span className={cn('text-[14px] font-semibold', on ? 'text-white' : 'text-[#070b19]')}>{formatLagosTime(iso)}</span>
                  </button>
                );
              })}
            </div>
            {offer.times.length > FIRST && (
              <button type="button" onClick={() => setMore((open) => !open)} className="self-start rounded-[6px] text-[14px] font-semibold text-[#070b19] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
                {more ? copy.fewer : copy.more}
              </button>
            )}
          </>
        )}
      </section>

      <button
        type="button"
        onClick={() => navigate(`/book/${visit.business.slug}/services?service=${encodeURIComponent(offer.serviceId)}`)}
        className="flex h-[47px] items-center gap-2 rounded-[18px] border border-[#e2e4e9] px-4 text-left transition-colors hover:border-[#070b19] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none"
      >
        <span className="flex-1 text-[14px] font-medium text-[#070b19]">{copy.different}</span>
        <span className="text-[14px] font-semibold text-[#070b19]">{copy.change}</span>
        <Icon src={chevronRight} className="h-4 w-4" />
      </button>

      <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
        <Icon src={lock} className="mt-px h-4 w-4 opacity-70" />
        <span>{copy.note}</span>
      </p>

      {/* the summary and Book it: pinned on phones, at the card's foot on desktop */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:mt-4 lg:border-0 lg:p-0">
        <div className="mx-auto flex max-w-[560px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold text-[#070b19]">{picked ? formatLagosDayTime(picked) : copy.pick}</p>
            <p className="mt-0.5 truncate text-[12px] text-[#666666] italic">
              {what} · {formatNaira(offer.price)}
            </p>
          </div>
          {action(false)}
        </div>
      </div>
    </div>
  );
}

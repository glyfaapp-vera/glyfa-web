import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { LinkButton } from '@/components/ui/LinkButton';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { GLYFA_WORDMARK_URL } from '@/data/assets';
import { LANDING_STATE } from '@/lib/landingLink';
import { bookingPageCopy } from '@/data/slotCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { dateKey, weekFrom } from '@/lib/availability';
import { downloadIcs } from '@/lib/ics';
import { dateKeyOf, formatLength, formatSlotTime, HOLD_MINUTES } from '@/lib/slots';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { publicBookingApi, type BookingPage, type ConfirmedBooking, type SlotHold, type SlotOffer } from '@/services/publicBookingApi';
import { ChipGroup } from '../services/ChipGroup';
import { formatNaira } from '../services/serviceRules';
import { formatDay, formatShortTime } from '../calendar/calendarRules';
import { WeekStrip } from '../calendar/WeekStrip';
import { TickIllustration } from '../security/SecurityIcons';
import { useFlowStep } from '../useFlowStep';

type BookStep = 'time' | 'confirm' | 'booked' | 'taken' | 'paid-once';

const SLUGS: Record<BookStep, string> = {
  time: '',
  confirm: 'confirm',
  booked: 'booked',
  taken: 'taken',
  'paid-once': 'paid-once',
};

const copy = bookingPageCopy;
const DRAFT_KEY = 'glyfa.booking';

interface BookingDraft {
  /** slug/service: a draft from another link doesn't carry over */
  link: string;
  day: string | null;
  startsAt: string | null;
  hold: SlotHold | null;
  /** made once per hold, so paying again is matched to the first payment */
  requestId: string | null;
  booking: ConfirmedBooking | null;
  taken: { startsAt: string; staffName: string; alternatives: SlotOffer[] } | null;
}

const emptyDraft = (link: string): BookingDraft => ({ link, day: null, startsAt: null, hold: null, requestId: null, booking: null, taken: null });

type PageLoad = { status: 'loading' } | { status: 'failed' } | { status: 'not-found' } | { status: 'ready'; page: BookingPage };

// M-15.1–15.3b: the customer's side, no app or sign-in. BusinessPage (M-17) comes first and
// picks the service. DESIGN-PENDING: nothing asks who the customer is yet
export function BookingFlow() {
  const { slug = '', serviceId = '', staffId = '' } = useParams();
  const navigate = useNavigate();
  const base = `/book/${slug}/${serviceId}/${staffId}`;
  const { step, goTo, pathFor } = useFlowStep(base, SLUGS);
  const link = `${slug}/${serviceId}`;
  const [stored, setStored] = usePersistentState<BookingDraft>(DRAFT_KEY, emptyDraft(link));
  const draft = stored.link === link ? stored : emptyDraft(link);
  const setDraft = useCallback((change: Partial<BookingDraft>) => setStored((current) => ({ ...(current.link === link ? current : emptyDraft(link)), ...change })), [link, setStored]);
  const [load, setLoad] = useState<PageLoad>({ status: 'loading' });

  const fetchPage = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', page: await publicBookingApi.getBookingPage(slug, serviceId, staffId) });
    } catch (error) {
      setLoad({ status: error instanceof AuthApiError && error.code === 'not-found' ? 'not-found' : 'failed' });
    }
  }, [slug, serviceId, staffId]);

  useEffect(() => {
    void fetchPage();
  }, [fetchPage]);

  if (step === null || load.status === 'not-found') return <NotFoundPage />;

  // a step opened without what it needs goes back to picking a time
  const missing =
    (step === 'confirm' && !draft.hold) ||
    (step === 'booked' && !draft.booking) ||
    (step === 'paid-once' && !draft.booking) ||
    (step === 'taken' && !draft.taken);
  if (missing) return <Navigate to={pathFor('time')} replace />;

  /** the other person's page when the new time is with someone else */
  const goToStaff = (offerStaffId: string, target: BookStep) => {
    if (offerStaffId === staffId) goTo(target);
    else navigate(`/book/${slug}/${serviceId}/${offerStaffId}${SLUGS[target] ? `/${SLUGS[target]}` : ''}`);
  };

  async function hold(startsAt: string, forStaff: string) {
    const result = await publicBookingApi.holdSlot(slug, { serviceId, staffId: forStaff, startsAt });
    if (result.status === 'held') {
      // `taken` stays until the next race: clearing it here would bounce the taken step
      setDraft({ hold: result.hold, requestId: crypto.randomUUID(), booking: null });
      goToStaff(forStaff, 'confirm');
    } else {
      const staffName = load.status === 'ready' ? load.page.staff.name : '';
      setDraft({ taken: { startsAt, staffName, alternatives: result.alternatives } });
      goTo('taken', { replace: true });
    }
  }

  let content: ReactNode;
  switch (step) {
    case 'time':
      content =
        load.status === 'ready' ? (
          <PickTime
            page={load.page}
            slug={slug}
            day={draft.day}
            startsAt={draft.startsAt}
            onDay={(day) => setDraft({ day, startsAt: null })}
            onTime={(startsAt) => setDraft({ startsAt })}
            onContinue={(startsAt) => hold(startsAt, staffId)}
          />
        ) : null;
      break;
    case 'confirm':
      content = (
        <Confirm
          slug={slug}
          hold={draft.hold!}
          requestId={draft.requestId!}
          onBooked={(booking) => {
            setDraft({ booking });
            goTo('booked');
          }}
          onAlreadyPaid={(booking) => {
            setDraft({ booking });
            goTo('paid-once');
          }}
          // the hold stays in the draft: clearing it would send this step back to picking a
          // time before the route moves on. the next hold replaces it
          onTaken={(alternatives) => {
            const current = draft.hold!;
            setDraft({ taken: { startsAt: current.startsAt, staffName: current.staff.name, alternatives } });
            goTo('taken', { replace: true });
          }}
          onChangeTime={() => {
            void publicBookingApi.releaseHold(slug, draft.hold!.id).catch(() => undefined);
            setDraft({ startsAt: null });
            goTo('time');
          }}
        />
      );
      break;
    case 'booked':
      content = (
        <Booked
          booking={draft.booking!}
          businessName={load.status === 'ready' ? load.page.business.name : ''}
          area={load.status === 'ready' ? load.page.business.area : ''}
          onDone={() => {
            setStored(emptyDraft(link));
            navigate(`/book/${slug}`, { replace: true });
          }}
        />
      );
      break;
    case 'paid-once':
      content = <PaidOnce booking={draft.booking!} onView={() => goTo('booked', { replace: true })} />;
      break;
    case 'taken':
      content = <Taken taken={draft.taken!} free={load.status === 'ready' && load.page.service.deposit === 0} onBook={(offer) => hold(offer.startsAt, offer.staffId)} onOtherDays={() => goTo('time')} />;
      break;
  }

  // the business card heads every step except the two outcomes
  // the business card heads Confirm and Taken only, as in the design
  const showBusiness = step === 'confirm' || step === 'taken';
  const loadsPage = step !== 'booked' && step !== 'paid-once';

  return (
    <>
      {/* outside the layout, whose animated wrappers would trap it */}
      {step === 'booked' && <ConfettiCannon fireOnMount />}
      <BookingLayout>
        {load.status === 'failed' ? (
          <div className="animate-step">
            <Callout tone="error" live>
              {copy.loadFailed}
            </Callout>
            <Button variant="outline" fullWidth className="mt-4" onClick={() => void fetchPage()}>
              {copy.retry}
            </Button>
          </div>
        ) : (
          <>
            {showBusiness && <BusinessCard page={load.status === 'ready' ? load.page : null} />}
            {load.status === 'loading' && loadsPage ? <PageSkeleton /> : content}
          </>
        )}
      </BookingLayout>
    </>
  );
}

function BookingLayout({ children }: { children: ReactNode }) {
  return (
    // the design's light grey page behind white cards on desktop
    <div className="min-h-screen bg-white lg:bg-[#f7f9fc]">
      <header className="flex h-16 items-center border-b border-[#eef1f5] bg-white px-4 lg:h-[72px] lg:px-8">
        <Link to="/" state={LANDING_STATE} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2">
          <img src={GLYFA_WORDMARK_URL} alt="glyfa" className="h-6 w-auto lg:h-7" />
        </Link>
      </header>
      <main className="px-4 py-5 lg:px-8 lg:pt-8">
        {/* the design puts this in a card on desktop and runs it flat on phones */}
        <div className="mx-auto flex w-full max-w-[540px] flex-col gap-4 lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-8">{children}</div>
      </main>
    </div>
  );
}

function BusinessCard({ page }: { page: BookingPage | null }) {
  return (
    <div className="flex min-h-[78px] flex-col justify-center gap-1 rounded-[20px] bg-[#070b19] px-[18px] py-4">
      {page && (
        <>
          <p className="font-head text-[17px] font-semibold text-white">{page.business.name}</p>
          <p className="font-body text-[13px] text-white/70">{page.business.area}</p>
        </>
      )}
    </div>
  );
}

function PageSkeleton() {
  const { showSkeleton } = useSkeletonTiming(true);
  return showSkeleton ? <ListRowsSkeleton rows={3} withPill={false} /> : null;
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="font-body text-[15px] font-semibold text-[#0b0f19]">{children}</p>;
}

// M-15.1. only starts that fit the whole service are offered
function PickTime({
  page,
  slug,
  day,
  startsAt,
  onDay,
  onTime,
  onContinue,
}: {
  page: BookingPage;
  slug: string;
  day: string | null;
  startsAt: string | null;
  onDay: (day: string) => void;
  onTime: (startsAt: string) => void;
  onContinue: (startsAt: string) => Promise<void>;
}) {
  const today = dateKey(new Date());
  const days = weekFrom(today);
  const first = days[0]!;
  const last = days[6]!;
  const [openDays, setOpenDays] = useState<string[] | null>(null);
  const [times, setTimes] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [holding, setHolding] = useState(false);
  const length = formatLength(page.service.minutes);
  const shownDay = day ?? openDays?.[0] ?? today;

  useEffect(() => {
    let cancelled = false;
    publicBookingApi
      .getOpenDays(slug, page.service.id, page.staff.id, first, last)
      .then((list) => !cancelled && setOpenDays(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [slug, page.service.id, page.staff.id, first, last]);

  useEffect(() => {
    if (openDays === null) return;
    let cancelled = false;
    setTimes(null);
    publicBookingApi
      .getTimes(slug, page.service.id, page.staff.id, shownDay)
      .then((list) => !cancelled && setTimes(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [slug, page.service.id, page.staff.id, shownDay, openDays]);

  const chosen = startsAt && times?.includes(startsAt) ? startsAt : null;

  async function next() {
    if (!chosen) return;
    setHolding(true);
    try {
      await onContinue(chosen);
    } catch {
      setFailed(true);
    } finally {
      setHolding(false);
    }
  }

  return (
    <SkeletonReveal>
      <div className="flex flex-col gap-4">
        <AuthHeading className="mb-0 lg:mb-0" title={copy.pick.title} description={copy.pick.description(page.service.name, page.staff.name, length)} />
        <WeekStrip
          start={today}
          canGoEarlier={false}
          onShift={() => undefined}
          showNav={false}
          label={copy.pick.days}
          onPick={onDay}
          dayState={(key) => ({ selected: key === shownDay, muted: openDays !== null && !openDays.includes(key) })}
        />
        <SectionLabel>{copy.pick.timesFor(formatDay(shownDay), length)}</SectionLabel>
        {failed ? (
          <Callout tone="error" live>
            {copy.pick.loadFailed}
          </Callout>
        ) : times === null ? (
          <ListRowsSkeleton rows={1} withPill={false} />
        ) : times.length === 0 ? (
          <p className="font-body text-[14px] text-[#4c5b73]">{copy.pick.noTimes}</p>
        ) : (
          <TimeChips label={copy.pick.times} options={times} value={chosen} onChange={onTime} format={formatSlotTime} />
        )}
        <Button fullWidth disabled={!chosen} loading={holding} onClick={() => void next()}>
          <ButtonIcon name="arrow-right" />
          {copy.pick.next}
        </Button>
      </div>
    </SkeletonReveal>
  );
}

/** the design's BP/Chip at 14px, for times */
function TimeChips<T extends string>({ label, options, value, onChange, format }: { label: string; options: readonly T[]; value: T | null; onChange: (value: T) => void; format: (value: T) => string }) {
  return (
    <ChipGroup
      label={label}
      hideLabel
      options={options}
      value={value}
      onChange={onChange}
      format={format}
      className="[&_button]:font-body [&_button]:px-4 [&_button]:py-2.5 [&_button]:text-[14px] [&_button]:text-[#070b19] [&_button]:border-[#dce2eb]"
    />
  );
}

// M-15.2. the slot is held for 10 minutes while they pay
function Confirm({
  slug,
  hold,
  requestId,
  onBooked,
  onAlreadyPaid,
  onTaken,
  onChangeTime,
}: {
  slug: string;
  hold: SlotHold;
  requestId: string;
  onBooked: (booking: ConfirmedBooking) => void;
  onAlreadyPaid: (booking: ConfirmedBooking) => void;
  onTaken: (alternatives: SlotOffer[]) => void;
  onChangeTime: () => void;
}) {
  const [busy, setBusy] = useState<'pay' | 'skip' | null>(null);
  const [failed, setFailed] = useState<'pay' | 'skip' | null>(null);
  const { service, staff } = hold;
  const deposit = formatNaira(service.deposit);
  const free = service.deposit === 0;
  const optional = !free && Boolean(service.depositOptional);

  async function book(how: 'pay' | 'skip') {
    setBusy(how);
    setFailed(null);
    try {
      const result = await (how === 'pay' ? publicBookingApi.payDeposit : publicBookingApi.bookWithoutDeposit)(slug, hold.id, requestId);
      if (result.status === 'booked') onBooked(result.booking);
      else if (result.status === 'already-paid') onAlreadyPaid(result.booking);
      else onTaken(result.alternatives);
    } catch {
      setFailed(how);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="animate-step flex flex-col gap-4">
      <AuthHeading className="mb-0 lg:mb-0" title={copy.confirm.title} description={free ? copy.confirm.descriptionFree : optional ? copy.confirm.descriptionOptional : copy.confirm.description} />
      <div className="flex flex-col gap-2">
        <ListRow title={copy.confirm.serviceRow(service.name, staff.name)} description={copy.confirm.serviceLine(formatLength(service.minutes), formatNaira(service.price))} />
        <ListRow title={copy.confirm.when(formatDay(dateKeyOf(hold.startsAt)), formatSlotTime(hold.startsAt))} description={copy.confirm.ends(formatSlotTime(hold.endsAt))} />
        {!free && <ListRow title={optional ? copy.confirm.depositOptionalTitle : copy.confirm.depositTitle} description={(optional ? copy.confirm.depositOptional : copy.confirm.deposit)(deposit)} />}
      </div>
      <Callout tone="info" title={copy.confirm.heldTitle(HOLD_MINUTES)}>
        {(free || optional ? copy.confirm.heldFree : copy.confirm.held)(formatShortTime(hold.startsAt), staff.name)}
      </Callout>
      {failed && (
        <Callout tone="error" live>
          {free || failed === 'skip' ? copy.confirm.confirmFailed : copy.confirm.payFailed}
        </Callout>
      )}
      <div className="flex flex-col gap-2.5">
        <Button fullWidth loading={busy === 'pay' || (free && busy === 'skip')} disabled={!free && busy === 'skip'} onClick={() => void book(free ? 'skip' : 'pay')}>
          <ButtonIcon name={free ? 'check' : 'lock'} />
          {free ? copy.confirm.confirmFree : copy.confirm.pay(deposit)}
        </Button>
        {/* DESIGN-PENDING: the design only has the Pay button */}
        {optional && (
          <Button variant="outline" fullWidth loading={busy === 'skip'} disabled={busy === 'pay'} onClick={() => void book('skip')}>
            <ButtonIcon name="check" />
            {copy.confirm.skipDeposit}
          </Button>
        )}
        <LinkButton icon="clock-link" onClick={onChangeTime} disabled={busy !== null}>
          {copy.confirm.changeTime}
        </LinkButton>
      </div>
    </div>
  );
}

// M-15.3
function Booked({ booking, businessName, area, onDone }: { booking: ConfirmedBooking; businessName: string; area: string; onDone: () => void }) {
  const day = formatDay(dateKeyOf(booking.startsAt));
  const free = booking.depositPaid === 0;
  return (
    <div className="animate-step flex flex-col gap-4">
      <Outcome title={copy.booked.title} description={copy.booked.description(booking.serviceName, booking.staffName, day, formatSlotTime(booking.startsAt))} />
      <ListRow title={copy.booked.receipt(booking.receipt)} description={free ? copy.booked.receiptLineFree : copy.booked.receiptLine(formatNaira(booking.depositPaid))} trailing={free ? undefined : <Pill tone="success">{copy.booked.paid}</Pill>} />
      <div className="flex flex-col gap-2.5">
        <Button
          fullWidth
          onClick={() =>
            downloadIcs(
              {
                uid: booking.id,
                title: copy.calendarEvent(booking.serviceName, booking.staffName, businessName),
                location: [businessName, area].filter(Boolean).join(', '),
                startsAt: booking.startsAt,
                endsAt: booking.endsAt,
              },
              `${booking.receipt}.ics`,
            )
          }
        >
          <ButtonIcon name="calendar" />
          {copy.booked.addToCalendar}
        </Button>
        <Button variant="outline" fullWidth onClick={onDone}>
          <ButtonIcon name="check" />
          {copy.booked.done}
        </Button>
      </div>
    </div>
  );
}

// M-15.3b: Pay tapped twice, or a retry. nothing doubles
function PaidOnce({ booking, onView }: { booking: ConfirmedBooking; onView: () => void }) {
  const day = formatDay(dateKeyOf(booking.startsAt));
  const free = booking.depositPaid === 0;
  return (
    <div className="animate-step flex flex-col gap-4">
      <Outcome title={copy.paidOnce.title} description={free ? copy.paidOnce.descriptionFree : copy.paidOnce.description} />
      <div className="flex flex-col gap-2">
        <ListRow title={copy.paidOnce.booking} description={copy.paidOnce.bookingLine(day, formatSlotTime(booking.startsAt), booking.staffName)} trailing={<Pill tone="success">{copy.paidOnce.confirmed}</Pill>} />
        {!free && <ListRow title={copy.paidOnce.payment} description={copy.paidOnce.paymentLine(formatNaira(booking.depositPaid))} trailing={<Pill tone="success">{copy.paidOnce.paid}</Pill>} />}
        <ListRow title={copy.paidOnce.receipt} description={copy.paidOnce.receiptLine(booking.receipt)} trailing={<Pill tone="success">{copy.paidOnce.sent}</Pill>} />
      </div>
      <Button fullWidth onClick={onView}>
        <ButtonIcon name="arrow-right" />
        {copy.paidOnce.view}
      </Button>
    </div>
  );
}

// M-15.3a: lost a same-moment race. not charged
function Taken({ taken, free, onBook, onOtherDays }: { taken: NonNullable<BookingDraft['taken']>; /** no deposit, so no charge to mention */ free: boolean; onBook: (offer: SlotOffer) => Promise<void>; onOtherDays: () => void }) {
  const offers = taken.alternatives;
  const keyOf = (offer: SlotOffer) => `${offer.staffId}|${offer.startsAt}`;
  const [picked, setPicked] = useState<string | null>(offers[0] ? keyOf(offers[0]) : null);
  const [holding, setHolding] = useState(false);
  const [failed, setFailed] = useState(false);
  const offer = offers.find((item) => keyOf(item) === picked) ?? null;

  async function book() {
    if (!offer) return;
    setHolding(true);
    setFailed(false);
    try {
      await onBook(offer);
    } catch {
      setFailed(true);
    } finally {
      setHolding(false);
    }
  }

  return (
    <div className="animate-step flex flex-col gap-4">
      <AuthHeading className="mb-0 lg:mb-0" title={copy.taken.title} description={copy.taken.description(formatSlotTime(taken.startsAt), taken.staffName)} />
      {!free && (
        <Callout tone="success" title={copy.taken.notChargedTitle}>
          {copy.taken.notCharged}
        </Callout>
      )}
      <SectionLabel>{copy.taken.nextFree}</SectionLabel>
      {offers.length === 0 ? (
        <p className="font-body text-[14px] text-[#4c5b73]">{copy.taken.noOffers}</p>
      ) : (
        <TimeChips
          label={copy.taken.nextFree}
          options={offers.map(keyOf)}
          value={picked}
          onChange={setPicked}
          format={(key) => {
            const item = offers.find((entry) => keyOf(entry) === key)!;
            return copy.taken.offer(item.staffName, formatSlotTime(item.startsAt));
          }}
        />
      )}
      {failed && (
        <Callout tone="error" live>
          {copy.pick.loadFailed}
        </Callout>
      )}
      <div className="flex flex-col gap-2.5">
        {offer && (
          <Button fullWidth loading={holding} onClick={() => void book()}>
            <ButtonIcon name="check" />
            {copy.taken.bookInstead(formatSlotTime(offer.startsAt))}
          </Button>
        )}
        <LinkButton icon="calendar-link" onClick={onOtherDays}>
          {copy.taken.otherDays}
        </LinkButton>
      </div>
    </div>
  );
}

function Outcome({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <TickIllustration className="h-[153px]" />
      <h1 className="font-head text-[24px] font-semibold text-[#070b19]">{title}</h1>
      <p className="font-body max-w-[300px] text-[14px] text-[#4c5b73]">{description}</p>
    </div>
  );
}


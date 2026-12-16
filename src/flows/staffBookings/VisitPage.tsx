import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { staffBookingCopy } from '@/data/staffBookingCopy';
import { staffCopy } from '@/data/teamCopy';
import { bookingSpan, dateKey, weekdayOfKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { pageOf, PAGE_SIZE } from '@/lib/paging';
import { formatPhoneForDisplay } from '@/lib/phone';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { AuthApiError } from '@/services/authTypes';
import { bookingApi, type BookingDetail, type BookingMark } from '@/services/bookingApi';
import type { HomeBooking } from '@/services/homeTypes';
import { formatDay, formatShortTime, WEEKDAY_SHORT } from '../calendar/calendarRules';
import { formatHourRange } from '../calendar/visitRules';
import { LoadFailed } from '../customers/LoadFailed';
import { VisitConsentSection } from '../customers/VisitConsentSection';
import { fullStepClass, Tag } from '../hours/HoursParts';
import { OwnerOnlyNotice, Padlock } from '../shared/OwnerOnlyNotice';
import { StepActions } from '../shared/StepActions';
import { NoShowDialog } from './NoShowDialog';
import type { StaffHomeState } from './StaffHome';
import { markedText, useMarking } from './useMarking';
import { isOnDay, visitState } from './visitMarks';
import { SavedNote, VisitTag } from './VisitParts';
import arrowRight from '@/assets/icons/arrow-right.svg';
import lock from '@/assets/icons/lock.svg';

const copy = staffBookingCopy.visit;

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'refused' } | { status: 'not-found' } | { status: 'ready'; booking: BookingDetail };

// M-33.2, 33.3, 33.5 and 33.7. staff only open their own, even by direct link
export function VisitPage() {
  const { bookingId = '' } = useParams();
  return <Visit key={bookingId} bookingId={bookingId} />;
}

function Visit({ bookingId }: { bookingId: string }) {
  const navigate = useNavigate();
  const { business, home } = useAppData();
  const owner = business.viewer.role === 'owner';
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: 'loading' });
    bookingApi.getBooking(bookingId).then(
      (booking) => !cancelled && setLoad({ status: 'ready', booking }),
      (error) => {
        const code = error instanceof AuthApiError ? error.code : null;
        if (!cancelled) setLoad({ status: code === 'forbidden' ? 'refused' : code === 'not-found' ? 'not-found' : 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [bookingId, attempt]);

  const toBookings = () => navigate('/app');
  const back = <BackLink label={owner ? copy.backOwner : copy.back} onClick={toBookings} className="lg:mb-[18px]" />;

  if (load.status === 'not-found') {
    return (
      <div className={fullStepClass}>
        <OwnerOnlyNotice showLock={false} title={staffCopy.notFound.title} description={staffCopy.notFound.description} actionLabel={owner ? staffCopy.notFound.backOwner : staffCopy.notFound.back} onAction={toBookings} />
      </div>
    );
  }
  if (load.status === 'refused') {
    return (
      <div className={cn(fullStepClass, 'lg:pt-2')}>
        {back}
        <Refused ownerName={business.ownerName} onBack={toBookings} />
      </div>
    );
  }
  return (
    <div className={cn(fullStepClass, 'lg:pt-2')}>
      {back}
      {load.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => setAttempt((count) => count + 1)} />
      ) : load.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
      ) : (
        <SkeletonReveal className="flex flex-1 flex-col">
          <div className={cn('grid flex-1 items-start gap-5 max-lg:items-stretch', home.role === 'staff' && 'xl:grid-cols-[340px_minmax(0,1fr)]')}>
            {home.role === 'staff' && <OtherBookings bookings={home.myBookings} selectedId={bookingId} />}
            <VisitCard booking={load.booking} ownerName={owner ? null : business.ownerName} onChange={(booking) => setLoad({ status: 'ready', booking })} />
          </div>
        </SkeletonReveal>
      )}
    </div>
  );
}

/** "10am" today, "Sat 10am" on other days */
function shortWhen(booking: HomeBooking): string {
  const time = formatShortTime(booking.startsAt);
  return isOnDay(booking, new Date()) ? time : `${WEEKDAY_SHORT[weekdayOfKey(dateKey(new Date(booking.startsAt)))]} ${time}`;
}

function OtherBookings({ bookings, selectedId }: { bookings: HomeBooking[]; selectedId: string }) {
  // the same page of the list they came from
  const index = bookings.findIndex((booking) => booking.id === selectedId);
  const { items } = pageOf(bookings, Math.floor(Math.max(index, 0) / PAGE_SIZE) + 1);
  return (
    <ul className="hidden flex-col gap-1.5 rounded-[20px] border border-[#dce2eb] bg-white p-3 xl:flex">
      {items.map((booking) => (
        <li key={booking.id}>
          <Link
            to={`/app/bookings/${booking.id}`}
            replace
            aria-current={booking.id === selectedId ? 'true' : undefined}
            className={cn('font-body flex min-h-[41px] items-center gap-3 rounded-[12px] px-3 py-2 text-[#070b19] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]', booking.id === selectedId ? 'bg-[#f6ff99]' : 'hover:bg-[#fdffe3]')}
          >
            <span className="shrink-0 text-[13px] font-semibold leading-4">{shortWhen(booking)}</span>
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold leading-[17px]">{copy.title(booking.service, booking.customerFirstName)}</span>
            <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function VisitCard({ booking, ownerName, onChange }: { booking: BookingDetail; ownerName: string | null; onChange: (booking: BookingDetail) => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { busyId, mark, undo } = useMarking();
  const [asking, setAsking] = useState(false);
  /** which button is saving */
  const [saving, setSaving] = useState<BookingMark | 'undo' | null>(null);
  const state = visitState(booking);
  const marked = state === 'arrived' || state === 'done' || state === 'no-show' ? state : null;
  const open = state === 'confirmed' || state === 'pending';
  const today = isOnDay(booking, new Date());
  const busy = busyId !== null;
  const span = bookingSpan(booking);

  async function takeBack() {
    setSaving('undo');
    const next = await undo(booking.id);
    if (next) onChange(next);
    setSaving(null);
  }

  async function save(next: BookingMark) {
    setSaving(next);
    const saved = await mark(booking.id, next);
    setSaving(null);
    setAsking(false);
    if (!saved) return;
    if (next !== 'done') {
      onChange(saved);
      return;
    }
    // M-33.4: back on the list, with a note on phones and a toast on desktop
    if (desktop) toast({ title: markedText(saved, ownerName), topic: `visit-${saved.id}`, action: { label: staffBookingCopy.marked.undo, onClick: () => void undo(saved.id) } });
    navigate('/app', { state: { marked: saved } satisfies StaffHomeState });
  }

  const rows: [string, string, boolean?][] = [
    [copy.when, copy.whenValue(formatDay(span.key), formatHourRange(span.start, span.end, 'to'))],
    // phones drop what the title already says once there's progress to show
    [copy.service, booking.service, marked !== null],
    [copy.customer, booking.customerFirstName],
    ...(booking.customerPhone ? [[copy.phone, formatPhoneForDisplay(booking.customerPhone)] as [string, string]] : []),
    [copy.with, booking.mine ? copy.you : booking.staffName, marked !== null],
  ];
  const ask = () => navigate(`/app/ask-owner?booking=${encodeURIComponent(booking.id)}`);
  const askText = (
    <span className="inline-flex items-center gap-2">
      <ButtonIcon name="edit-link" />
      {ownerName && copy.ask(ownerName)}
    </span>
  );
  // the owner changes a booking in the calendar
  const canAsk = ownerName !== null && state !== 'cancelled' && open;

  return (
    <section className="flex min-w-0 flex-1 flex-col gap-3.5 lg:gap-4 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-7">
      {marked && !desktop && <SavedNote>{markedText(booking, ownerName)}</SavedNote>}
      <div className="flex flex-col items-start gap-1.5 lg:flex-row lg:items-center lg:gap-3">
        <AuthHeading title={copy.title(booking.service, booking.customerFirstName)} className="mb-0 lg:mb-0 lg:[&_h1]:text-[28px]" />
        <VisitTag booking={booking} />
      </div>
      {marked && desktop && <SavedNote>{markedText(booking, ownerName)}</SavedNote>}
      {(marked === 'arrived' || marked === 'done') && <Progress booking={booking} />}
      <dl className="font-body rounded-[14px] border border-[#dce2eb] bg-white text-[14px] leading-[17px] lg:rounded-[16px]">
        {rows.filter(([, , desktopOnly]) => desktop || !desktopOnly).map(([term, value]) => (
          <div key={term} className="flex items-start justify-between gap-4 border-b border-[#dce2eb] px-3.5 py-[13px] last:border-b-0 lg:px-4">
            <dt className="shrink-0 text-[#4c5b73]">{term}</dt>
            <dd className="text-right font-semibold text-[#070b19]">{value}</dd>
          </div>
        ))}
      </dl>
      {ownerName && !marked && (
        <p className="font-body flex gap-2.5 rounded-[14px] bg-[#edf1f6] px-3.5 py-3 text-[13px] font-medium leading-4 text-[#070b19]">
          <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          <span className="pt-px">{copy.private(ownerName, booking.customerPhone !== null)}</span>
        </p>
      )}
      {/* there was no visit to ask during */}
      {ownerName && marked !== 'no-show' && <VisitConsentSection bookingId={booking.id} name={booking.customerFirstName} ownerName={ownerName} />}
      {open && !today && <p className="font-body text-[13px] leading-4 text-[#4c5b73]">{copy.onTheDay}</p>}
      {desktop ? (
        <div className="flex flex-wrap items-center gap-2.5">
          {open && today && (
            <>
              <Button className="lg:h-[42px]" loading={saving === 'arrived'} disabled={busy} onClick={() => void save('arrived')}>
                <ButtonIcon name="check" />
                {copy.markArrived}
              </Button>
              <Button variant="outline" className="lg:h-[42px]" disabled={busy} onClick={() => setAsking(true)}>
                <ButtonIcon name={busy ? 'block-disabled' : 'block'} />
                {copy.markNoShow}
              </Button>
            </>
          )}
          {marked === 'arrived' && today && (
            <Button className="lg:h-[42px]" loading={saving === 'done'} disabled={busy} onClick={() => void save('done')}>
              <ButtonIcon name="check" />
              {copy.markDone}
            </Button>
          )}
          {marked && (
            <Button variant="outline" className="lg:h-[42px]" loading={saving === 'undo'} disabled={busy} onClick={() => void takeBack()}>
              <ButtonIcon name="refresh" />
              {copy.undoLong[marked]}
            </Button>
          )}
          {canAsk && (
            <TextLink className="mx-0 px-2 lg:text-[14px]" disabled={busy} onClick={ask}>
              {askText}
            </TextLink>
          )}
        </div>
      ) : (
        <StepActions className="max-lg:pt-4">
          {open && today && (
            <>
              <Button fullWidth loading={saving === 'arrived'} disabled={busy} onClick={() => void save('arrived')}>
                <ButtonIcon name="check" />
                {copy.markArrived}
              </Button>
              <Button variant="outline" fullWidth disabled={busy} onClick={() => setAsking(true)}>
                <ButtonIcon name={busy ? 'block-disabled' : 'block'} />
                {copy.markNoShow}
              </Button>
            </>
          )}
          {marked === 'arrived' && today && (
            <Button fullWidth loading={saving === 'done'} disabled={busy} onClick={() => void save('done')}>
              <ButtonIcon name="check" />
              {copy.markDone}
            </Button>
          )}
          {marked && (
            <TextLink disabled={busy} onClick={() => void takeBack()}>
              <span className="inline-flex items-center gap-2 py-2">
                <ButtonIcon name="refresh-link" />
                {copy.undo}
              </span>
            </TextLink>
          )}
          {canAsk && (
            <TextLink className="py-2" disabled={busy} onClick={ask}>
              {askText}
            </TextLink>
          )}
        </StepActions>
      )}
      {asking && <NoShowDialog booking={booking} ownerName={ownerName} saving={busy} onConfirm={() => void save('no-show')} onClose={() => setAsking(false)} />}
    </section>
  );
}

function Progress({ booking }: { booking: BookingDetail }) {
  const text = staffBookingCopy.progress;
  const { business } = useAppData();
  const { marks, customerFirstName, status } = booking;
  const arrived = marks?.arrivedAt ?? null;
  const done = marks?.doneAt ?? null;
  const by = (name: string | undefined) => (!name || name === business.viewer.displayName ? null : name);
  return (
    <ol className="font-body rounded-[14px] border border-[#dce2eb] bg-white lg:grid lg:grid-cols-3 lg:gap-2.5 lg:rounded-none lg:border-0">
      <Step on title={text.booked}>
        {status === 'pending' ? text.waitingFor(customerFirstName) : text.confirmedBy(customerFirstName)}
      </Step>
      <Step on={arrived !== null} title={text.arrived}>
        {arrived && text.markedAt(formatShortTime(arrived), by(marks?.arrivedBy))}
      </Step>
      <Step on={done !== null} title={text.done}>
        {done ? (
          text.markedAt(formatShortTime(done), by(marks?.doneBy))
        ) : (
          <>
            <span className="lg:hidden">{text.next}</span>
            <span className="hidden lg:inline">{text.nextShort}</span>
          </>
        )}
      </Step>
    </ol>
  );
}

function Step({ on, title, children }: { on: boolean; title: string; children: ReactNode }) {
  return (
    <li className={cn('grid grid-cols-[12px_minmax(0,1fr)] items-center gap-x-3 border-b border-[#dce2eb] px-3.5 py-3 last:border-b-0 lg:content-start lg:gap-x-2 lg:gap-y-1 lg:rounded-[14px] lg:border-b-0 lg:py-3.5', on && 'lg:bg-[#edf1f6]')}>
      <span aria-hidden="true" className={cn('h-3 w-3 rounded-full border-2 max-lg:row-span-2', on ? 'border-[#070b19] bg-[#070b19]' : 'border-[#dce2eb]')} />
      <p className={cn('text-[14px] font-semibold leading-[17px]', on ? 'text-[#070b19]' : 'text-[#4c5b73]')}>{title}</p>
      <p className="text-[13px] leading-4 text-[#4c5b73] max-lg:col-start-2 max-lg:mt-0.5 lg:col-span-2 lg:text-[12px] lg:leading-[15px]">{children}</p>
    </li>
  );
}

// M-33.7
function Refused({ ownerName, onBack }: { ownerName: string; onBack: () => void }) {
  const text = staffBookingCopy.refused;
  const desktop = useIsDesktop();
  return (
    <div className="flex flex-1 flex-col text-center max-lg:pt-6 lg:flex-none lg:items-center lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:px-6 lg:py-14">
      {/* TODO(design): the illustration is still a placeholder */}
      <Padlock />
      <AuthHeading title={text.title} description={text.description(ownerName)} className="mb-3 lg:mb-3.5 lg:max-w-[520px] [&_h1]:text-[22px] lg:[&_h1]:text-[26px] lg:[&>p]:text-[15px]" />
      <div>
        <Tag tone="red">{text.tag}</Tag>
      </div>
      <StepActions className="lg:mt-3.5">
        <Button variant={desktop ? 'outline' : 'primary'} fullWidth className={desktop ? cn(darkButtonClass, 'lg:h-[42px]') : undefined} onClick={onBack}>
          <ButtonIcon name="arrow-left" />
          {text.back}
        </Button>
      </StepActions>
    </div>
  );
}

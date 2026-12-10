import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { bookingActivityCopy } from '@/data/slotCopy';
import { formatNaira } from '@/flows/services/serviceRules';
import { dateKey } from '@/lib/availability';
import { formatLogTime, formatSlotSpan } from '@/lib/slots';
import { AuthApiError } from '@/services/authTypes';
import { bookingApi, type BookingActivity, type BookingEvent } from '@/services/bookingApi';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { formatDay } from './calendarRules';

const copy = bookingActivityCopy;

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'not-found' } | { status: 'forbidden' } | { status: 'ready'; activity: BookingActivity };

// M-15.6: every hold, payment, retry and receipt for one booking. owner only
export function BookingActivityPage() {
  const { bookingId = '' } = useParams();
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  usePageTitle(load.status === 'ready' ? copy.title(load.activity.customerFirstName, load.activity.service) : copy.heading);

  const fetchActivity = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', activity: await bookingApi.getActivity(bookingId) });
    } catch (error) {
      const code = error instanceof AuthApiError ? error.code : null;
      setLoad({ status: code === 'forbidden' ? 'forbidden' : code === 'not-found' ? 'not-found' : 'failed' });
    }
  }, [bookingId]);

  useEffect(() => {
    void fetchActivity();
  }, [fetchActivity]);

  if (load.status === 'forbidden') return <Navigate to="/app/locked" replace />;

  const toCalendar = (key?: string) => navigate(key ? `/app/calendar?${new URLSearchParams({ date: key, week: key })}` : '/app/calendar');
  const ready = load.status === 'ready' ? load.activity : null;

  const heading = (
    <>
      <BackLink label={copy.back} onClick={() => toCalendar()} />
      <AuthHeading
        title={ready ? copy.title(ready.customerFirstName, ready.service) : copy.heading}
        description={ready ? copy.description(formatDay(dateKey(new Date(ready.startsAt))), formatSlotSpan(ready.startsAt, ready.endsAt), ready.staffName) : undefined}
      />
    </>
  );

  if (load.status === 'failed' || load.status === 'not-found') {
    return (
      <div className="animate-step flex flex-col lg:max-w-[720px]">
        {heading}
        <Callout tone="error" live>
          {load.status === 'not-found' ? copy.notFound : copy.loadFailed}
        </Callout>
        {load.status === 'failed' && (
          <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={() => void fetchActivity()}>
            {copy.retry}
          </Button>
        )}
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex flex-col lg:max-w-[720px]">
        {heading}
        {showSkeleton && <ListRowsSkeleton rows={4} />}
      </div>
    );
  }
  if (!showContent) return null;

  const repeated = ready.events.some((event) => event.kind === 'repeat-ignored');

  return (
    <SkeletonReveal>
      <div className="flex flex-col lg:max-w-[720px]">
        {heading}
        <div className="flex flex-col gap-4 lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-8">
          <h2 className="font-body text-[15px] font-semibold text-[#0b0f19]">{copy.heading}</h2>
          {ready.events.length === 0 ? (
            <p className="font-body text-[13px] text-[#5b6475]">{copy.none}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {ready.events.map((event, index) => (
                <li key={`${event.kind}-${index}`}>
                  <EventRow event={event} customer={ready.customerFirstName} />
                </li>
              ))}
            </ul>
          )}
          {/* only says so once something was actually sent twice */}
          {repeated && (
            <Callout tone="success" title={copy.onceTitle}>
              {copy.once}
            </Callout>
          )}
          <div className="pt-2">
            <Button variant="outline" fullWidth className="lg:w-[260px]" onClick={() => toCalendar(dateKey(new Date(ready.startsAt)))}>
              <ButtonIcon name="calendar" />
              {copy.openInCalendar}
            </Button>
          </div>
        </div>
      </div>
    </SkeletonReveal>
  );
}

function EventRow({ event, customer }: { event: BookingEvent; customer: string }) {
  const time = formatLogTime(event.at);
  switch (event.kind) {
    case 'held':
      return <ListRow title={copy.held(customer)} description={copy.heldLine(time, event.minutes)} trailing={<Pill tone="success">{copy.heldPill}</Pill>} />;
    case 'paid':
      return <ListRow title={copy.paid} description={copy.paidLine(time, formatNaira(event.amount))} trailing={<Pill tone="success">{copy.paidPill}</Pill>} />;
    case 'repeat-ignored':
      return <ListRow title={copy.repeat} description={copy.repeatLine(time)} trailing={<Pill>{copy.repeatPill}</Pill>} />;
    case 'confirmed':
      return <ListRow title={copy.confirmed} description={copy.confirmedLine(time, event.receipt)} trailing={<Pill tone="success">{copy.confirmedPill}</Pill>} />;
  }
}

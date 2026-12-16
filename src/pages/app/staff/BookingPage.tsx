import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { staffCopy } from '@/data/teamCopy';
import { VisitConsentSection } from '@/flows/customers/VisitConsentSection';
import { formatBookingDay } from '@/flows/home/homeRules';
import { OwnerOnlyNotice } from '@/flows/shared/OwnerOnlyNotice';
import { StepActions, stepRootClass } from '@/flows/shared/StepActions';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import { bookingApi, type BookingDetail, type BookingMark } from '@/services/bookingApi';
import { businessApi } from '@/services/businessApi';
import { StaffLayout } from './StaffLayout';

const copy = staffCopy.booking;

type Load =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'refused' }
  | { status: 'not-found' }
  | { status: 'ready'; booking: BookingDetail };

// staff can only open their own bookings, even by direct URL
export function BookingPage() {
  const { bookingId = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [marking, setMarking] = useState<BookingMark | null>(null);
  const [markFailed, setMarkFailed] = useState<string | null>(null);
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  const [owner, setOwner] = useState(false);
  /** set for staff only, the owner records consent on the customer's page */
  const [ownerName, setOwnerName] = useState<string | null>(null);

  // owners can open every booking and get the owner panel, staff only their own
  useEffect(() => {
    let cancelled = false;
    businessApi
      .getProfile()
      .then((state) => {
        if (cancelled) return;
        setOwner(state.viewer.role === 'owner');
        if (state.viewer.role === 'staff') setOwnerName(state.ownerName);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    bookingApi
      .getBooking(bookingId)
      .then((booking) => {
        if (!cancelled) setLoad({ status: 'ready', booking });
      })
      .catch((error) => {
        if (cancelled) return;
        const code = error instanceof AuthApiError ? error.code : null;
        setLoad({ status: code === 'forbidden' ? 'refused' : code === 'not-found' ? 'not-found' : 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [bookingId]);

  const toBookings = () => navigate('/app');

  if (load.status === 'not-found') {
    return (
      <StaffLayout centered owner={owner}>
        <OwnerOnlyNotice
          showLock={false}
          title={staffCopy.notFound.title}
          description={staffCopy.notFound.description}
          actionLabel={owner ? staffCopy.notFound.backOwner : staffCopy.notFound.back}
          onAction={toBookings}
        />
      </StaffLayout>
    );
  }

  if (load.status === 'refused') {
    return (
      <StaffLayout centered>
        <OwnerOnlyNotice
          title={staffCopy.refused.title}
          description={staffCopy.refused.description}
          actionLabel={staffCopy.refused.back}
          onAction={toBookings}
          callout={{ title: staffCopy.refused.calloutTitle, body: staffCopy.refused.calloutBody }}
        />
      </StaffLayout>
    );
  }

  async function mark(next: BookingMark) {
    setMarking(next);
    setMarkFailed(null);
    try {
      await bookingApi.markBooking(bookingId, next);
      toast({ tone: 'success', title: copy.marked[next] });
      toBookings();
    } catch (error) {
      setMarkFailed(requestErrorMessage(error));
      setMarking(null);
    }
  }

  return (
    <StaffLayout onBack={toBookings} backLabel={owner ? undefined : copy.back} owner={owner}>
      {load.status === 'ready' && showContent ? (
        <SkeletonReveal>
          <BookingDetailView booking={load.booking} ownerName={ownerName} marking={marking} markFailed={markFailed} onMark={(next) => void mark(next)} />
        </SkeletonReveal>
      ) : load.status === 'failed' ? (
        <Callout tone="error" live>
          {copy.loadFailed}
        </Callout>
      ) : (
        showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
      )}
    </StaffLayout>
  );
}

function BookingDetailView({
  booking,
  ownerName,
  marking,
  markFailed,
  onMark,
}: {
  booking: BookingDetail;
  ownerName: string | null;
  marking: BookingMark | null;
  markFailed: string | null;
  onMark: (mark: BookingMark) => void;
}) {
  const shown = booking.customerPhone !== null;
  return (
    <div className={stepRootClass}>
      <AuthHeading
        title={copy.title(booking.service, booking.customerFirstName)}
        description={formatBookingDay(booking.startsAt)}
      />
      {booking.phonesShownToStaff && (
        <Callout tone="notice" title={copy.numbersOnTitle} className="mb-2.5">
          {copy.numbersOnBody}
        </Callout>
      )}
      <ul className="flex flex-col gap-2.5">
        <li>
          <ListRow title={copy.customer} description={booking.customerFirstName} />
        </li>
        <li>
          <ListRow title={copy.service} description={booking.service} />
        </li>
        <li>
          <ListRow
            title={copy.phone}
            description={shown ? formatPhoneForDisplay(booking.customerPhone!) : copy.hiddenByOwner}
            trailing={<Pill tone={shown ? 'success' : 'neutral'}>{shown ? copy.shownPill : copy.hiddenPill}</Pill>}
          />
        </li>
      </ul>
      {ownerName && <VisitConsentSection bookingId={booking.id} name={booking.customerFirstName} ownerName={ownerName} />}
      {markFailed && (
        <Callout tone="error" live className="mt-4">
          {markFailed}
        </Callout>
      )}
      <StepActions>
        <Button fullWidth loading={marking === 'arrived'} disabled={marking !== null} onClick={() => onMark('arrived')}>
          {copy.arrived}
        </Button>
        <Button variant="outline" fullWidth loading={marking === 'done'} disabled={marking !== null} onClick={() => onMark('done')}>
          {copy.done}
        </Button>
        <TextLink className="mt-1" disabled={marking !== null} onClick={() => onMark('no-show')}>
          {copy.noShow}
        </TextLink>
      </StepActions>
    </div>
  );
}

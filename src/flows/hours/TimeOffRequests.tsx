import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { Callout } from '@/components/ui/Callout';
import { ActionRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { teamHoursCopy } from '@/data/teamHoursCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { teamHoursApi, type Decisions, type TimeOffRequest } from '@/services/teamHoursApi';
import { formatDay } from '../calendar/calendarRules';
import { Avatar } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { StepActions } from '../shared/StepActions';
import { allSorted, fullStepClass, SortBookings, Tag } from './HoursParts';

const copy = teamHoursCopy.request;

const onlyCustomer = ({ bookings }: TimeOffRequest) => (bookings.length === 1 ? bookings[0]!.booking.customerFirstName : null);
const titleOf = (request: TimeOffRequest) => copy.title(request.person.name, formatDay(request.date));
const descriptionOf = (request: TimeOffRequest) => copy.description(onlyCustomer(request), request.bookings.length);

/** M-34.8 on the owner's Home: the whole card on desktop, a row that opens it on phones */
export function TimeOffRequests({ className }: { className?: string }) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [requests, setRequests] = useState<TimeOffRequest[]>([]);

  const load = useCallback(() => {
    // Home works without them
    teamHoursApi.getRequests().then(setRequests, () => undefined);
  }, []);
  useEffect(load, [load]);

  if (requests.length === 0) return null;
  return (
    <ul className={cn('animate-step flex flex-col gap-2.5 lg:gap-4', className)}>
      {requests.map((request) => (
        <li key={request.id}>
          {desktop ? (
            <RequestCard request={request} onDone={load} />
          ) : (
            // TODO(design): the phone Home has no way in to 34.8
            <ActionRow title={titleOf(request)} description={descriptionOf(request)} trailing={<Tag tone="yellow">{copy.needsYou}</Tag>} onClick={() => navigate(`/app/time-off/${request.id}`)} />
          )}
        </li>
      ))}
    </ul>
  );
}

// M-34.8 on phones
export function TimeOffRequestPage() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const { business } = useAppData();
  const desktop = useIsDesktop();
  const staff = business.viewer.role === 'staff';
  const { state, retry, showSkeleton, showContent } = useLoad<TimeOffRequest[]>(() => (staff ? Promise.resolve([]) : teamHoursApi.getRequests()));
  if (staff) return <Navigate to="/app/locked" replace />;
  // on desktop it's a card on Home
  if (desktop) return <Navigate to="/app" replace />;
  const request = state.status === 'ready' ? state.data.find((item) => item.id === requestId) : undefined;
  if (state.status === 'ready' && !request) return <Navigate to="/app" replace />;

  return (
    <div className={fullStepClass}>
      <BackLink label={copy.back} onClick={() => navigate('/app')} />
      {state.status === 'failed' ? (
        <LoadFailed message={teamHoursCopy.team.loadFailed} retryLabel={teamHoursCopy.team.retry} onRetry={retry} />
      ) : !request || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={2} />
      ) : (
        <SkeletonReveal className="flex flex-1 flex-col">
          <RequestStep request={request} onDone={() => navigate('/app', { replace: true })} />
        </SkeletonReveal>
      )}
    </div>
  );
}

function useDecide(request: TimeOffRequest, onDone: () => void) {
  const toast = useToast();
  // starts on the first person who's free, like the design
  const [decisions, setDecisions] = useState<Decisions>(() => Object.fromEntries(request.bookings.flatMap(({ booking, takers }) => (takers[0] ? [[booking.id, { kind: 'give', memberId: takers[0].id }]] : []))));
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const { person, bookings } = request;

  async function run(kind: 'accept' | 'decline') {
    setBusy(kind);
    try {
      await (kind === 'accept' ? teamHoursApi.acceptRequest(request.id, decisions) : teamHoursApi.declineRequest(request.id));
      toast({ title: kind === 'accept' ? copy.accepted(person.name, formatDay(request.date)) : copy.declined(person.name) });
      onDone();
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setBusy(null);
    }
  }

  return {
    busy,
    decisions,
    onDecide: (id: string, decision: Decisions[string]) => setDecisions((previous) => ({ ...previous, [id]: decision })),
    ready: allSorted(bookings, decisions),
    acceptLabel: acceptLabel(request, decisions),
    accept: () => void run('accept'),
    decline: () => void run('decline'),
  };
}

function acceptLabel({ bookings }: TimeOffRequest, decisions: Decisions): string {
  if (bookings.length === 0) return copy.accept;
  if (bookings.length > 1) return copy.saveAll;
  const { booking, takers } = bookings[0]!;
  const decision = decisions[booking.id];
  const taker = decision?.kind === 'give' && takers.find((item) => item.id === decision.memberId);
  if (taker) return taker.role === 'owner' ? copy.takeIt : copy.give(taker.name);
  return copy.rebook(booking.customerFirstName);
}

function RequestCard({ request, onDone }: { request: TimeOffRequest; onDone: () => void }) {
  const { person, bookings } = request;
  const { busy, decisions, onDecide, ready, acceptLabel: label, accept, decline } = useDecide(request, onDone);
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] border-[1.5px] border-[#070b19] bg-white p-5">
      <div className="flex items-center gap-2.5">
        <Avatar name={person.name} className="h-11 w-11 text-[17.6px]" />
        <div className="min-w-0 flex-1">
          <h2 className="font-head text-[20px] font-semibold leading-[1.5] text-[#070b19]">{titleOf(request)}</h2>
          <p className="font-body mt-0.5 text-[14px] leading-[17px] text-[#4c5b73]">{descriptionOf(request)}</p>
        </div>
        <Tag tone="yellow">{copy.needsYou}</Tag>
      </div>
      <SortBookings bookings={bookings} decisions={decisions} onDecide={onDecide} line={(booking) => copy.was(booking.service, person.name)} renderTag={() => <Tag tone="muted">{teamHoursCopy.clash.toDo}</Tag>} />
      {bookings.length > 0 && (
        <p className="font-body text-[13px] leading-4 text-[#4c5b73]">
          {copy.appliesTitle(person.name)}. {copy.message(onlyCustomer(request))}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button variant="outline" className={cn(darkButtonClass, 'lg:h-[42px]')} loading={busy === 'accept'} disabled={!ready || busy !== null} onClick={accept}>
          <ButtonIcon name="check" />
          {label}
        </Button>
        <Button variant="outline" className="lg:h-[42px]" loading={busy === 'decline'} disabled={busy !== null} onClick={decline}>
          <ButtonIcon name="block" />
          {copy.decline(person.name)}
        </Button>
      </div>
    </section>
  );
}

function RequestStep({ request, onDone }: { request: TimeOffRequest; onDone: () => void }) {
  const { person, bookings } = request;
  const { busy, decisions, onDecide, ready, acceptLabel: label, accept, decline } = useDecide(request, onDone);
  return (
    <>
      <AuthHeading title={titleOf(request)} description={descriptionOf(request)} />
      <SortBookings bookings={bookings} decisions={decisions} onDecide={onDecide} line={(booking) => copy.was(booking.service, person.name)} renderTag={() => <Tag tone="yellow">{copy.needsYou}</Tag>} />
      {bookings.length > 0 && (
        <Callout tone="info" title={copy.appliesTitle(person.name)} className="mt-4">
          {copy.message(onlyCustomer(request))}
        </Callout>
      )}
      <StepActions>
        <Button fullWidth loading={busy === 'accept'} disabled={!ready || busy !== null} onClick={accept}>
          <ButtonIcon name="check" />
          {label}
        </Button>
        <TextLink disabled={busy !== null} onClick={decline}>
          {copy.decline(person.name)}
        </TextLink>
      </StepActions>
    </>
  );
}

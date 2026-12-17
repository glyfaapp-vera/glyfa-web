import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { teamHoursCopy } from '@/data/teamHoursCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { removeStaffApi, type BookingToSort, type CalendarBooking, type RemovalDecision, type RemovalDecisions, type StaffProfile } from '@/services/removeStaffApi';
import { RateChips } from '../commission/RateParts';
import { Avatar } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { allSorted, bookingTitle, fullStepClass, Tag, wideHeadingClass } from '../hours/HoursParts';
import { StepActions } from '../shared/StepActions';
import { CancelVisitDialog } from './CancelVisitDialog';
import { giveAllTo, quickTakers, visitWhen } from './removalRules';
import block from '@/assets/icons/block-danger.svg';

const copy = removeStaffCopy.sort;

interface SortStepProps {
  person: StaffProfile;
  busy: boolean;
  onRemove: (decisions: RemovalDecisions) => void;
}

// M-35.4, 35.4a and 35.5: nobody is removed until every booking has a decision
export function SortStep({ person, busy, onRemove }: SortStepProps) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton, showContent } = useLoad<BookingToSort[]>(() => removeStaffApi.getBookingsToSort(person.id));
  const [decisions, setDecisions] = useState<RemovalDecisions>({});
  const [cancelling, setCancelling] = useState<CalendarBooking | null>(null);

  const profile = `/app/staff/${person.id}`;
  const bookings = state.status === 'ready' ? state.data : [];
  // they were cancelled or moved since. removing is one step then
  if (state.status === 'ready' && bookings.length === 0) return <Navigate to={`${profile}/remove`} replace />;

  const back = () => navigate(`${profile}/remove`, { replace: true });
  const decide = (bookingId: string, decision: RemovalDecision) => setDecisions((previous) => ({ ...previous, [bookingId]: decision }));
  const done = bookings.filter(({ booking }) => decisions[booking.id]).length;
  const ready = allSorted(bookings, decisions);
  // red only once they've started, an untouched list isn't a mistake
  const warn = done > 0 && !ready;
  const quick = quickTakers(bookings);
  const list = { bookings, decisions, warn, busy, onDecide: decide, onCancel: setCancelling };

  return (
    <div className={cn(fullStepClass, 'lg:pt-2')}>
      <BackLink label={desktop ? person.name : copy.back} onClick={() => !busy && back()} className="lg:mb-[18px]" />
      {state.status === 'failed' ? (
        <LoadFailed message={teamHoursCopy.team.loadFailed} retryLabel={teamHoursCopy.team.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={3} />
      ) : (
        <SkeletonReveal className="flex flex-1 flex-col">
          <div className="mb-2.5 flex flex-col gap-2.5 lg:mb-[18px] lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            <AuthHeading title={copy.title(bookings.length)} description={copy.description} mobileDescription={copy.descriptionPhone} className={wideHeadingClass} />
            {quick.length > 0 && (
              <div className="font-body flex shrink-0 flex-wrap items-center gap-2 text-[13px] font-medium leading-4 text-[#4c5b73]">
                {copy.quick}
                <RateChips label={copy.quick} options={quick.map((item) => item.id)} value={null} format={(id) => quick.find((item) => item.id === id)!.name} onChange={(id) => !busy && setDecisions((previous) => giveAllTo(id, bookings, previous))} />
              </div>
            )}
          </div>
          {desktop ? <BookingsTable {...list} /> : <BookingCards {...list} />}
          {warn && (
            <p role="status" className="font-body mt-2.5 flex items-start gap-2.5 rounded-[14px] bg-[#ffeded] px-3.5 py-3 text-[13px] font-medium leading-4 text-[#bf2626] lg:mt-[18px]">
              <img src={block} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
              {copy.left(bookings.length - done, person.name)}
            </p>
          )}
          {desktop ? (
            <footer className="mt-[18px] flex items-center gap-3">
              <div className="font-body min-w-0 flex-1">
                <p aria-live="polite" className="text-[15px] font-semibold leading-[18px] text-[#070b19]">
                  {copy.progress(done, bookings.length)}
                </p>
                <p className="mt-0.5 text-[13px] leading-4 text-[#4c5b73]">{copy.accessEnds}</p>
              </div>
              <Button variant="outline" className="lg:h-[42px]" disabled={busy} onClick={() => navigate(profile, { replace: true })}>
                {copy.cancel}
              </Button>
              <Button variant="outline" className={cn(darkButtonClass, 'lg:h-[42px]')} loading={busy} disabled={!ready} onClick={() => onRemove(decisions)}>
                <ButtonIcon name="remove-person" />
                {removeStaffCopy.profile.removeName(person.name)}
              </Button>
            </footer>
          ) : (
            <StepActions>
              <Button fullWidth loading={busy} disabled={!ready} onClick={() => onRemove(decisions)}>
                <ButtonIcon name="remove-person" />
                {removeStaffCopy.profile.removeName(person.name)}
              </Button>
            </StepActions>
          )}
        </SkeletonReveal>
      )}
      {cancelling && (
        <CancelVisitDialog
          booking={cancelling}
          personName={person.name}
          onClose={() => setCancelling(null)}
          onDecide={(decision) => {
            decide(cancelling.id, decision);
            setCancelling(null);
          }}
        />
      )}
    </div>
  );
}

interface ListProps {
  bookings: BookingToSort[];
  decisions: RemovalDecisions;
  warn: boolean;
  busy: boolean;
  onDecide: (bookingId: string, decision: RemovalDecision) => void;
  onCancel: (booking: CalendarBooking) => void;
}

const REBOOK = 'rebook';
const CANCEL = 'cancel';

function Choices({ item: { booking, takers }, decision, busy, onDecide, onCancel }: { item: BookingToSort; decision: RemovalDecision | undefined } & Pick<ListProps, 'busy' | 'onDecide' | 'onCancel'>) {
  return (
    <RateChips
      label={bookingTitle(booking)}
      options={[...takers.map((person) => person.id), REBOOK, ...(removeStaffApi.canCancelVisits ? [CANCEL] : [])]}
      value={!decision ? null : decision.kind === 'give' ? decision.memberId : decision.kind}
      format={(id) => (id === REBOOK ? copy.rebook : id === CANCEL ? copy.cancelVisit : takers.find((person) => person.id === id)!.name)}
      onChange={(id) => {
        if (busy) return;
        // cancelling asks first (M-35.5)
        if (id === CANCEL) onCancel(booking);
        else onDecide(booking.id, id === REBOOK ? { kind: 'rebook' } : { kind: 'give', memberId: id });
      }}
    />
  );
}

const noTakersText = ({ booking, takers, onlyThem }: BookingToSort) => (takers.length > 0 ? null : onlyThem ? copy.onlyThem(booking.service) : copy.nobodyFree);

const StatusTag = ({ decided, warn }: { decided: boolean; warn: boolean }) => <Tag tone={decided ? 'green' : warn ? 'red' : 'muted'}>{decided ? copy.sorted : copy.toDo}</Tag>;

function BookingCards({ bookings, decisions, warn, ...actions }: ListProps) {
  return (
    <ul className="flex flex-col gap-2.5">
      {bookings.map((item) => {
        const { booking } = item;
        const decision = decisions[booking.id];
        const note = noTakersText(item);
        return (
          <li key={booking.id} className={cn('font-body flex flex-col gap-2 rounded-[16px] border bg-white px-4 py-3 transition-colors', warn && !decision ? 'border-[#bf2626]' : 'border-[#dce2eb]')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{bookingTitle(booking)}</p>
                <p className="mt-0.5 text-[13px] leading-4 text-[#4c5b73]">{booking.service}</p>
              </div>
              <StatusTag decided={Boolean(decision)} warn={warn} />
            </div>
            <Choices item={item} decision={decision} {...actions} />
            {note && <p className="text-[12px] leading-[15px] text-[#4c5b73]">{note}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function BookingsTable({ bookings, decisions, warn, ...actions }: ListProps) {
  const head = 'h-[39px] text-left text-[12px] font-semibold text-[#4c5b73]';
  return (
    <div className="overflow-hidden rounded-[20px] border border-[#dce2eb] bg-white">
      <table className="font-body w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th scope="col" className={cn(head, 'w-[190px] pl-5 xl:w-[280px]')}>
              {copy.columns.booking}
            </th>
            <th scope="col" className={cn(head, 'w-[120px] xl:w-[170px]')}>
              {copy.columns.service}
            </th>
            <th scope="col" className={head}>
              {copy.columns.decision}
            </th>
            <th scope="col" className={cn(head, 'w-[90px] pr-5 xl:w-[130px]')}>
              {copy.columns.status}
            </th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((item) => {
            const { booking } = item;
            const decision = decisions[booking.id];
            const note = noTakersText(item);
            return (
              <tr key={booking.id} className={cn('border-t border-[#dce2eb] transition-colors', warn && !decision && 'bg-[#fff7f7]')}>
                <th scope="row" className="py-4 pl-5 text-left">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={booking.customerFirstName} className="h-[34px] w-[34px] text-[13.6px]" />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold leading-[17px] text-[#070b19]">{booking.customerFirstName}</span>
                      <span className="mt-px block text-[12px] font-normal leading-[15px] text-[#4c5b73]">{visitWhen(booking)}</span>
                    </span>
                  </span>
                </th>
                <td className="pr-3 text-[14px] leading-[17px] text-[#4c5b73]">{booking.service}</td>
                <td className="py-4 pr-3">
                  <Choices item={item} decision={decision} {...actions} />
                  {note && <p className="mt-1.5 text-[12px] leading-[15px] text-[#4c5b73]">{note}</p>}
                </td>
                <td className="pr-5">
                  <StatusTag decided={Boolean(decision)} warn={warn} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

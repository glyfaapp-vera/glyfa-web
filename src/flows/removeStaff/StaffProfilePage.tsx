import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { dangerButtonClass } from '@/components/ui/buttonStyles';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { useToast } from '@/components/ui/Toast';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { cn } from '@/lib/cn';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { removeStaffApi, type Removal, type RemovalDecisions, type StaffProfile } from '@/services/removeStaffApi';
import { Avatar } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { ConfirmStep } from './ConfirmStep';
import { PastWorkPage } from './PastWorkPage';
import { workingDaysText } from './removalRules';
import { RemovedStep } from './RemovedStep';
import { RemovingStep } from './RemovingStep';
import { SortStep } from './SortStep';
import arrowRight from '@/assets/icons/arrow-right.svg';
import check from '@/assets/icons/check.svg';
import clock from '@/assets/icons/clock.svg';
import lock from '@/assets/icons/lock.svg';
import removePerson from '@/assets/icons/remove-person-danger.svg';

const copy = removeStaffCopy.profile;
const STEPS = [undefined, 'remove', 'bookings', 'removed', 'past-work'];

// M-35: a staff member's profile, and removing them. owner only
export function StaffProfilePage() {
  const { business } = useAppData();
  const { memberId = '', step } = useParams();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  if (!STEPS.includes(step)) return <NotFoundPage embedded />;
  if (step === 'removed') return <RemovedStep memberId={memberId} />;
  if (step === 'past-work') return <PastWorkPage memberId={memberId} />;
  return <TeamMember key={memberId} memberId={memberId} step={step} />;
}

const POLL_MS = 700;

function TeamMember({ memberId, step }: { memberId: string; step: string | undefined }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton, showContent } = useLoad<StaffProfile[]>(() => removeStaffApi.listProfiles());
  const [starting, setStarting] = useState(false);
  const [removal, setRemoval] = useState<Removal | null>(null);

  // the removal carries on without this page, this only watches it
  useEffect(() => {
    if (!removal) return;
    if (removal.removedAt) {
      navigate(`/app/staff/${memberId}/removed`, { replace: true, state: { removal } });
      return;
    }
    const timer = setTimeout(() => {
      // a missed check tries again on the next one
      removeStaffApi.getRemoval(memberId).then(setRemoval, () => setRemoval((previous) => previous && { ...previous }));
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [removal, memberId, navigate]);

  const person = state.status === 'ready' ? state.data.find((item) => item.id === memberId) : undefined;
  // an old link can point at someone who left, and the owner's details are in the business profile
  if (state.status === 'ready' && !person) return <Navigate to="/app/team" replace />;
  if (person?.role === 'owner') return <Navigate to="/app/profile" replace />;

  const path = `/app/staff/${memberId}`;

  async function remove(decisions: RemovalDecisions) {
    setStarting(true);
    try {
      setRemoval(await removeStaffApi.removeStaff(memberId, decisions));
    } catch (error) {
      const unsure = error instanceof AuthApiError && (error.code === 'timeout' || error.code === 'network');
      toast({ tone: 'error', title: unsure ? removeStaffCopy.sort.unsure : removeStaffCopy.sort.failed, description: unsure ? removeStaffCopy.sort.unsureBody : requestErrorMessage(error) });
    }
    setStarting(false);
  }

  const removing = removal && <RemovingStep removal={removal} desktop={desktop} onClose={() => navigate('/app/team', { replace: true })} />;
  if (removing && !desktop) return removing;

  if (person && showContent && step === 'bookings') {
    return (
      <>
        <SortStep person={person} busy={starting || removal !== null} onRemove={(decisions) => void remove(decisions)} />
        {removing}
      </>
    );
  }

  const confirm = person && showContent && step === 'remove' && !removal && (
    <ConfirmStep person={person} desktop={desktop} busy={starting} onClose={() => navigate(path, { replace: true })} onNext={() => (person.upcomingBookings > 0 ? navigate(`${path}/bookings`) : void remove({}))} />
  );
  if (confirm && !desktop) return confirm;

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/team')} className="lg:mb-[18px]" />
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent || !person ? (
        showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />
      ) : (
        <SkeletonReveal>
          <div className="grid items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
            <TeamList people={state.data} selectedId={memberId} />
            <Profile person={person} />
          </div>
        </SkeletonReveal>
      )}
      {confirm}
      {removing}
    </div>
  );
}

function TeamList({ people, selectedId }: { people: StaffProfile[]; selectedId: string }) {
  return (
    <ul className="hidden flex-col gap-1.5 rounded-[20px] border border-[#dce2eb] bg-white p-3 xl:flex">
      {people.map((person) => {
        const owner = person.role === 'owner';
        const selected = person.id === selectedId;
        return (
          <li key={person.id}>
            <Link
              to={owner ? '/app/profile' : `/app/staff/${person.id}`}
              replace={!owner}
              aria-current={selected ? 'true' : undefined}
              className={cn('font-body flex min-h-[54px] items-center gap-2.5 rounded-[12px] px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]', selected ? 'bg-[#f6ff99]' : 'hover:bg-[#fdffe3]')}
            >
              <Avatar name={person.name} className="h-[34px] w-[34px] text-[13.6px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold leading-[17px] text-[#070b19]">{owner ? copy.you(person.name) : person.name}</span>
                <span className="mt-px block truncate text-[12px] leading-[15px] text-[#4c5b73]">{owner ? copy.owner : copy.listLine(person.title ?? copy.staff, person.services.length)}</span>
              </span>
              <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// M-35.2
function Profile({ person }: { person: StaffProfile }) {
  const navigate = useNavigate();
  const path = `/app/staff/${person.id}`;
  const tile = 'max-lg:px-2.5 [&>p:last-child]:whitespace-normal lg:rounded-[16px] lg:p-4 lg:[&>p:first-child]:text-[26px] lg:[&>p:first-child]:leading-[39px] lg:[&>p:last-child]:text-[13px] lg:[&>p:last-child]:leading-4';
  return (
    <section className="flex min-w-0 flex-col gap-3.5 lg:gap-[18px] lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-7">
      <div className="flex items-center gap-3.5 lg:gap-4">
        <Avatar name={person.name} className="h-16 w-16 text-[25.6px] lg:h-[72px] lg:w-[72px] lg:text-[28.8px]" />
        <AuthHeading title={person.name} description={copy.line(person.title ?? copy.staff, formatPhoneForDisplay(person.phone))} className="mb-0 min-w-0 flex-1 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-0.5 lg:[&>p]:text-[15px]" />
        {/* TODO(design): Edit has no screen to open yet */}
        <Button variant="outline" className="hidden shrink-0 lg:inline-flex lg:h-[42px]">
          <ButtonIcon name="edit" />
          {copy.edit}
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-2.5 lg:gap-3">
        <StatTile value={person.upcomingBookings} label={copy.upcoming} className={cn(tile, 'lg:hidden')} />
        <StatTile value={person.upcomingBookings} label={copy.upcomingLong(person.upcomingBookings)} className={cn(tile, 'hidden lg:block')} />
        {person.pastVisits !== null && <StatTile value={person.pastVisits} label={copy.past(person.pastVisits)} className={tile} />}
        {person.phonesSignedIn !== null && <StatTile value={person.phonesSignedIn} label={copy.phones(person.phonesSignedIn)} className={tile} />}
      </div>
      <ul className="max-lg:rounded-[16px] max-lg:border max-lg:border-[#dce2eb] max-lg:bg-white max-lg:px-4 max-lg:py-0.5 lg:grid lg:grid-cols-3 lg:gap-3">
        <Setting icon={check} title={copy.services} to={`${path}/services`}>
          {person.services.join(', ') || copy.noServices}
        </Setting>
        <Setting icon={clock} title={copy.hours} to={`/app/team-hours/${person.id}`}>
          {workingDaysText(person.weekly) || copy.noHours}
        </Setting>
        <Setting icon={lock} title={copy.access} to="/app/team/permissions">
          {copy.accessBody}
        </Setting>
      </ul>
      <div className="font-body relative flex items-center gap-3 rounded-[16px] bg-[#ffeded] px-4 py-3.5 text-[#bf2626] lg:gap-3.5 lg:px-[18px] lg:py-4">
        <span className="flex shrink-0 items-center justify-center lg:h-10 lg:w-10 lg:rounded-full lg:bg-white">
          <img src={removePerson} alt="" aria-hidden="true" className="h-5 w-5 lg:h-[18px] lg:w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          {/* phones: the whole row opens it. desktop has its own button */}
          <p className="text-[15px] font-semibold leading-[18px]">
            <Link to={`${path}/remove`} className="after:absolute after:inset-0 after:rounded-[16px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#bf2626] lg:hidden">
              {copy.remove}
            </Link>
            <span className="hidden lg:inline">{copy.remove}</span>
          </p>
          <p className="mt-0.5 text-[12px] leading-[15px] lg:text-[13px] lg:leading-4">{copy.removeBody(person.upcomingBookings)}</p>
        </div>
        <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4 lg:hidden" />
        <Button variant="outline" className={cn(dangerButtonClass, 'hidden shrink-0 lg:inline-flex lg:h-10')} onClick={() => navigate(`${path}/remove`)}>
          <ButtonIcon name="remove-person" />
          {copy.removeName(person.name)}
        </Button>
      </div>
    </section>
  );
}

function Setting({ icon, title, to, children }: { icon: string; title: string; to: string; children: ReactNode }) {
  return (
    <li className="relative min-w-0 border-[#dce2eb] transition-colors max-lg:border-t max-lg:first:border-t-0 lg:rounded-[16px] lg:border lg:bg-white lg:hover:bg-[#fdffe3]">
      <Link
        to={to}
        className="font-body grid min-h-[58px] grid-cols-[18px_minmax(0,1fr)_16px] items-center gap-x-3 py-3 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-[12px] focus-visible:after:ring-2 focus-visible:after:ring-[#070b19] lg:gap-x-2 lg:gap-y-2 lg:p-4"
      >
        <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px] max-lg:row-span-2" />
        <span className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{title}</span>
        <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4 max-lg:row-span-2" />
        <span className="truncate text-[12px] leading-[15px] text-[#4c5b73] max-lg:col-start-2 max-lg:row-start-2 max-lg:mt-0.5 lg:col-span-3 lg:text-[13px] lg:leading-4">{children}</span>
      </Link>
    </li>
  );
}

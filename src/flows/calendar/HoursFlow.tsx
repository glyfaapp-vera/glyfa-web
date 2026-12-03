import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { calendarCopy } from '@/data/calendarCopy';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import {
  availabilityApi,
  type Availability,
  type AvailabilityChange,
  type CalendarBooking,
  type ClashChoice,
  type TeamPerson,
} from '@/services/availabilityApi';
import { useFlowStep } from '../useFlowStep';
import { BreaksStep } from './BreaksStep';
import { ClashStep } from './ClashStep';
import { DaysOffStep } from './DaysOffStep';
import { HubStep } from './HubStep';
import { PreviewStep } from './PreviewStep';
import { SavedStep } from './SavedStep';
import { WeeklyStep } from './WeeklyStep';

type HoursStepName = 'hub' | 'weekly' | 'breaks' | 'daysOff' | 'clash' | 'saved' | 'preview';

const SLUGS: Record<HoursStepName, string> = {
  hub: '',
  weekly: 'weekly',
  breaks: 'breaks',
  daysOff: 'days-off',
  clash: 'clash',
  saved: 'saved',
  preview: 'preview',
};

export interface PendingChange {
  change: AvailabilityChange;
  clashes: CalendarBooking[];
}

export interface SavedChange {
  change: AvailabilityChange;
  rebookAsked: string[];
  /** bookings left in place outside the new time */
  kept: number;
}

// M-16 working hours and days off. the owner sets hours for everyone; staff change only their
// own breaks and days off. a change that hits existing bookings shows the clash before anything
// is saved, and the server refuses whatever the person isn't allowed to change
export function HoursFlow() {
  const navigate = useNavigate();
  const toast = useToast();
  const { business } = useAppData();
  const desktop = useIsDesktop();
  const staff = business.viewer.role === 'staff';
  const [params] = useSearchParams();
  const { step, pathFor } = useFlowStep('/app/calendar/hours', SLUGS);
  const [people, setPeople] = useState<TeamPerson[] | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [saved, setSaved] = useState<SavedChange | null>(null);

  const requested = params.get('who');
  const person = people
    ? (people.find((item) => item.id === requested) ?? (staff ? people[0] : (people.find((item) => item.role === 'owner') ?? people[0])))
    : undefined;
  const who = person?.id ?? null;
  const loading = !failed && (!people || availability?.memberId !== who);
  const { showSkeleton } = useSkeletonTiming(loading);

  const go = useCallback(
    (target: HoursStepName, options: { replace?: boolean } = {}) => navigate(`${pathFor(target)}${who ? `?who=${who}` : ''}`, options),
    [navigate, pathFor, who],
  );

  const fetchPeople = useCallback(async () => {
    setFailed(false);
    try {
      setPeople(await availabilityApi.listPeople());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void fetchPeople();
  }, [fetchPeople]);

  useEffect(() => {
    if (!who) return;
    let cancelled = false;
    availabilityApi
      .getAvailability(who)
      .then((result) => !cancelled && setAvailability(result))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [who]);

  // a clash or saved result belongs to one visit: forget it once the person is back on hours.
  // going Back from the clash keeps it, so the edit screen reopens with the same change
  useEffect(() => {
    if (step === 'hub') {
      setPending(null);
      setSaved(null);
    }
    if (step === 'saved') setPending(null);
  }, [step]);

  if (step === null) return <NotFoundPage />;
  if (staff && step === 'weekly') return <Navigate to={pathFor('hub')} replace />;
  if (step === 'clash' && !pending) return <Navigate to={pathFor('hub')} replace />;
  if (step === 'saved' && !saved) return <Navigate to={pathFor('hub')} replace />;

  /** check first; a clash goes to the clash screen, otherwise it's saved straight away */
  async function submit(change: AvailabilityChange) {
    if (!who) return;
    const clashes = await availabilityApi.checkChange(who, change);
    if (clashes.length > 0) {
      setPending({ change, clashes });
      go('clash');
      return;
    }
    const applied = await availabilityApi.applyChange(who, change, 'keep');
    setAvailability(applied.availability);
    if (change.kind === 'days-off') {
      setSaved({ change, rebookAsked: [], kept: 0 });
      go('saved', { replace: true });
    } else {
      toast({ tone: 'success', title: change.kind === 'weekly' ? calendarCopy.weekly.saved : calendarCopy.breaks.saved });
      go('hub', { replace: true });
    }
  }

  async function resolve(choice: ClashChoice) {
    if (!who || !pending) return;
    const applied = await availabilityApi.applyChange(who, pending.change, choice);
    setAvailability(applied.availability);
    setSaved({ change: pending.change, rebookAsked: applied.rebookAsked, kept: choice === 'keep' ? pending.clashes.length : 0 });
    go('saved', { replace: true });
  }

  const backToCalendar = () => navigate(`/app/calendar${who && !staff ? `?who=${who}` : ''}`);

  let content;
  if (failed) {
    content = (
      <>
        <BackLink label={calendarCopy.hub.back} onClick={backToCalendar} />
        <AuthHeading title={staff ? calendarCopy.staffHub.title : calendarCopy.hub.title} />
        <Callout tone="error" live>
          {calendarCopy.hub.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={() => void fetchPeople()}>
          {calendarCopy.hub.retry}
        </Button>
      </>
    );
  } else if (loading || !availability || !person || !people) {
    content = showSkeleton ? <ListRowsSkeleton rows={4} /> : null;
  } else {
    const shared = { person, availability, staff };
    // reopened from the clash: keep what was being changed
    const change = pending?.change;
    const editStep = (target: 'weekly' | 'breaks' | 'daysOff') => {
      switch (target) {
        case 'weekly':
          return <WeeklyStep {...shared} initial={change?.kind === 'weekly' ? change : undefined} onBack={() => go('hub')} onSubmit={submit} />;
        case 'breaks':
          return <BreaksStep {...shared} initial={change?.kind === 'breaks' ? change.breaks : undefined} onBack={() => go('hub')} onSubmit={submit} />;
        case 'daysOff':
          return <DaysOffStep {...shared} initial={change?.kind === 'days-off' ? change : undefined} onBack={() => go('hub')} onSubmit={submit} />;
      }
    };
    switch (step) {
      case 'hub':
        content = (
          <HubStep
            {...shared}
            people={people}
            ownerName={business.ownerName}
            onBack={backToCalendar}
            onWho={(id) => navigate(`${pathFor('hub')}?who=${id}`, { replace: true })}
            onOpen={(target) => go(target)}
          />
        );
        break;
      case 'weekly':
      case 'breaks':
      case 'daysOff':
        content = editStep(step);
        break;
      case 'clash': {
        // desktop: the clash pops up over the screen the change came from (design)
        const origin = pending!.change.kind === 'days-off' ? 'daysOff' : pending!.change.kind;
        content = (
          <>
            {desktop && <div inert>{editStep(origin)}</div>}
            <ClashStep pending={pending!} asDialog={desktop} onBack={() => navigate(-1)} onResolve={resolve} onCancel={() => go('hub', { replace: true })} />
          </>
        );
        break;
      }
      case 'saved':
        content = <SavedStep saved={saved!} onBack={() => go('hub', { replace: true })} onAddMore={() => go('daysOff', { replace: true })} />;
        break;
      case 'preview':
        content = <PreviewStep {...shared} onBack={() => go('hub')} />;
        break;
    }
  }

  return (
    // phones: steps without the tab bar fill the screen so their actions sit at the bottom (design).
    // the hub keeps the tab bar, so its button just follows the content
    <div key={step} className={`animate-step flex flex-col ${step === 'hub' ? '' : 'max-lg:min-h-[calc(100dvh-7rem)]'}`}>
      {content}
    </div>
  );
}

import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { calendarCopy } from '@/data/calendarCopy';
import { teamHoursCopy } from '@/data/teamHoursCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import { teamHoursApi, type BookingToSort, type Decisions, type HoursChange, type PersonHours } from '@/services/teamHoursApi';
import { formatWorkDay, WEEKDAY_LONG, WEEKDAY_SHORT } from '../calendar/calendarRules';
import { DayEditor } from '../calendar/WeeklyStep';
import { Avatar, SwitchRow } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { StepActions } from '../shared/StepActions';
import { allSorted, fullStepClass, HoursDialog, Note, SortBookings, Tag } from './HoursParts';
import { clashDay, describeChange, workingDays, workingDaysLong } from './hoursRules';
import { LockedHours } from './LockedHours';
import arrowRight from '@/assets/icons/arrow-right.svg';
import edit from '@/assets/icons/edit.svg';
import lock from '@/assets/icons/lock.svg';

const copy = teamHoursCopy.person;
const team = teamHoursCopy.team;

// M-34.2 and 34.3. owner only
export function PersonHoursPage() {
  const { business } = useAppData();
  const { step } = useParams();
  if (business.viewer.role === 'staff') return <LockedHours />;
  if (step && step !== 'clash') return <NotFoundPage embedded />;
  return <OwnerPersonHoursPage />;
}

function OwnerPersonHoursPage() {
  const { memberId = '', step } = useParams();
  const navigate = useNavigate();
  const { state, retry, showSkeleton, showContent } = useLoad<PersonHours[]>(() => teamHoursApi.getTeamHours());
  const person = state.status === 'ready' ? state.data.find((item) => item.id === memberId) : undefined;
  // an old link can point at someone who left
  if (state.status === 'ready' && !person) return <Navigate to="/app/team-hours" replace />;

  return (
    <div className={cn(fullStepClass, 'lg:pt-2')}>
      {/* the clash has its own Back on phones */}
      <BackLink label={copy.back} onClick={() => navigate('/app/team-hours')} className={cn('lg:mb-[18px]', step === 'clash' && 'max-lg:hidden')} />
      {state.status === 'failed' ? (
        <LoadFailed message={team.loadFailed} retryLabel={team.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent || !person ? (
        showSkeleton && <ListRowsSkeleton rows={6} withPill={false} />
      ) : (
        <SkeletonReveal className="flex flex-1 flex-col">
          <div className="grid flex-1 items-start gap-5 max-lg:items-stretch xl:grid-cols-[300px_minmax(0,1fr)]">
            <TeamList people={state.data} selectedId={memberId} />
            <Editor key={memberId} person={person} />
          </div>
        </SkeletonReveal>
      )}
    </div>
  );
}

function TeamList({ people, selectedId }: { people: PersonHours[]; selectedId: string }) {
  return (
    <ul className="hidden flex-col gap-1.5 rounded-[20px] border border-[#dce2eb] bg-white p-3 xl:flex">
      {people.map((person) => (
        <li key={person.id}>
          <Link
            to={`/app/team-hours/${person.id}`}
            replace
            aria-current={person.id === selectedId ? 'true' : undefined}
            className={cn('font-body flex min-h-[54px] items-center gap-2.5 rounded-[12px] px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]', person.id === selectedId ? 'bg-[#f6ff99]' : 'hover:bg-[#fdffe3]')}
          >
            <Avatar name={person.name} className="h-[34px] w-[34px] text-[13.6px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold leading-[17px] text-[#070b19]">{person.role === 'owner' ? team.you(person.name) : person.name}</span>
              <span className="mt-px block truncate text-[12px] leading-[15px] text-[#4c5b73]">{workingDays(person.weekly)}</span>
            </span>
            <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Editor({ person }: { person: PersonHours }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { step } = useParams();
  const before: HoursChange = { weekly: person.weekly, breaks: person.breaks, canBlockOwnTime: person.canBlockOwnTime };
  const [draft, setDraft] = useState<HoursChange>(before);
  const [editing, setEditing] = useState<Weekday | null>(null);
  const [clashes, setClashes] = useState<BookingToSort[]>([]);
  const [decisions, setDecisions] = useState<Decisions>({});
  const [saving, setSaving] = useState(false);

  const path = `/app/team-hours/${person.id}`;
  const own = person.role === 'owner';
  const change = describeChange(person.name, before, draft);
  const deciding = step === 'clash';
  if (deciding && clashes.length === 0) return <Navigate to={path} replace />;

  const fail = (error: unknown) => toast({ tone: 'error', title: copy.saveFailed, description: requestErrorMessage(error) });

  async function save() {
    setSaving(true);
    try {
      const found = await teamHoursApi.checkHours(person.id, draft);
      if (found.length > 0) {
        setClashes(found);
        // choices made before going back still stand if that person is still free
        setDecisions((previous) =>
          Object.fromEntries(
            found.flatMap(({ booking, takers }) => {
              const decision = previous[booking.id];
              return decision && (decision.kind === 'rebook' || takers.some((item) => item.id === decision.memberId)) ? [[booking.id, decision]] : [];
            }),
          ),
        );
        navigate(`${path}/clash`);
      } else {
        await apply({});
      }
    } catch (error) {
      fail(error);
    }
    setSaving(false);
  }

  async function apply(chosen: Decisions) {
    const saved = await teamHoursApi.saveHours(person.id, draft, chosen);
    if (desktop) {
      const text = teamHoursCopy.saved;
      toast({
        title: own ? text.toastOwn : text.toast(person.name, workingDaysLong(saved.person.weekly)),
        topic: 'team-hours',
        action: {
          label: text.undo,
          onClick: () =>
            void teamHoursApi
              .undoHours(saved.undoId)
              .then(() => {
                // only where the old hours are showing. anywhere else, stay: they may be editing someone by now
                const open = window.location.pathname.replace(/\/$/, '');
                if (open === '/app/team-hours' || open === path) navigate('/app/team-hours', { replace: true, state: null });
              })
              .catch((error) => toast({ tone: 'error', title: text.undoFailed, description: requestErrorMessage(error) })),
        },
      });
    }
    navigate('/app/team-hours', { replace: true, state: { saved } });
  }

  async function saveWithDecisions() {
    setSaving(true);
    try {
      await apply(decisions);
    } catch (error) {
      fail(error);
      setSaving(false);
    }
  }

  const clash = deciding && (
    <ClashStep
      person={person}
      day={clashDay(before.weekly, draft.weekly)}
      clashes={clashes}
      decisions={decisions}
      saving={saving}
      desktop={desktop}
      onDecide={(id, decision) => setDecisions((previous) => ({ ...previous, [id]: decision }))}
      onSave={() => void saveWithDecisions()}
      onBack={() => navigate(-1)}
    />
  );
  if (clash && !desktop) return clash;

  return (
    <>
      <section className="flex min-w-0 flex-1 flex-col lg:gap-3.5 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-6">
        <div className="flex items-center gap-3 max-lg:mb-3">
          <Avatar name={person.name} className="hidden h-12 w-12 text-[19px] lg:flex" />
          <AuthHeading title={own ? copy.titleOwn : copy.title(person.name)} description={copy.onlyYou(own ? team.owner : (person.title ?? team.staff))} className="mb-0 lg:mb-0 lg:[&_h1]:text-[22px] [&>p]:mt-1 lg:[&>p]:mt-0.5 lg:[&>p]:text-[13px]" />
        </div>

        <ul className="grid gap-1 lg:grid-cols-2 lg:gap-2.5">
          {WEEKDAYS.map((day) => {
            const value = draft.weekly[day];
            return (
              <li key={day} className="font-body relative flex min-h-14 items-center gap-2.5 rounded-[14px] border border-[#dce2eb] bg-white px-3.5 transition-colors hover:bg-[#fdffe3] lg:min-h-[52px]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditing(day)}
                  aria-label={calendarCopy.weekly.editDay(WEEKDAY_LONG[day])}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-[14px] after:absolute after:inset-0 after:rounded-[14px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#070b19]"
                >
                  <span className="w-9 font-semibold text-[#070b19] lg:flex-1">{WEEKDAY_SHORT[day]}</span>
                  <span className={value.open ? 'font-semibold text-[#070b19]' : 'text-[#4c5b73]'}>{formatWorkDay(value)}</span>
                  {value.open && <img src={edit} alt="" aria-hidden="true" className="hidden h-3.5 w-3.5 lg:block" />}
                </button>
                <Switch size="lg" checked={value.open} disabled={saving} label={calendarCopy.weekly.openToggle(WEEKDAY_LONG[day])} className="z-10 lg:order-first" onChange={(open) => setDraft((previous) => ({ ...previous, weekly: { ...previous.weekly, [day]: { ...value, open } } }))} />
              </li>
            );
          })}
        </ul>

        {!own && (
          <div className="max-lg:mt-3">
            <SwitchRow title={copy.canBlock(person.name)} description={copy.canBlockNote} checked={draft.canBlockOwnTime} disabled={saving} onChange={(canBlockOwnTime) => setDraft((previous) => ({ ...previous, canBlockOwnTime }))} />
          </div>
        )}

        {desktop ? (
          <footer className="flex items-center gap-2.5 border-t border-[#dce2eb] pt-4">
            <div className="font-body min-w-0 flex-1">
              <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{change?.title ?? teamHoursCopy.change.none}</p>
              <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{change?.note ?? teamHoursCopy.change.noneNote}</p>
            </div>
            <Button variant="outline" className="lg:h-[42px]" disabled={saving} onClick={() => navigate('/app/team-hours')}>
              {copy.cancel}
            </Button>
            <Button variant="outline" loading={saving} disabled={!change} className={cn(darkButtonClass, 'lg:h-[42px]')} onClick={() => void save()}>
              <ButtonIcon name="check" />
              {own ? copy.saveOwn : copy.save(person.name)}
            </Button>
          </footer>
        ) : (
          <StepActions className="max-lg:pt-5">
            <Button fullWidth loading={saving} disabled={!change} onClick={() => void save()}>
              <ButtonIcon name="check" />
              {own ? copy.saveOwn : copy.save(person.name)}
            </Button>
          </StepActions>
        )}
      </section>

      {editing && (
        <DayEditor
          key={editing}
          day={editing}
          personName={person.name}
          weekly={draft.weekly}
          value={draft.weekly[editing]}
          breaks={draft.breaks}
          onSave={(value, breaks) => {
            setDraft((previous) => ({ ...previous, weekly: { ...previous.weekly, [editing]: value }, breaks }));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {clash}
    </>
  );
}

interface ClashStepProps {
  person: PersonHours;
  /** "Saturday" */
  day: string | null;
  clashes: BookingToSort[];
  decisions: Decisions;
  saving: boolean;
  desktop: boolean;
  onDecide: (bookingId: string, decision: Decisions[string]) => void;
  onSave: () => void;
  onBack: () => void;
}

// M-34.3: nothing is saved until every booking has someone
function ClashStep({ person, day, clashes, decisions, saving, desktop, onDecide, onSave, onBack }: ClashStepProps) {
  const text = teamHoursCopy.clash;
  const title = text.title(day ? text.days(day) : text.hours, clashes.length);
  const description = text.description(person.name, day, clashes.length);
  const ready = allSorted(clashes, decisions);
  const list = <SortBookings bookings={clashes} decisions={decisions} onDecide={onDecide} line={(booking) => booking.service} renderTag={(decided) => <Tag tone={decided ? 'green' : 'muted'}>{decided ? text.sorted : text.toDo}</Tag>} />;

  if (desktop) {
    return (
      <HoursDialog title={title} description={description} onClose={() => !saving && onBack()} className="w-[600px]">
        {list}
        <Note icon={lock} title={text.nothingTitle} className="mt-4">
          {text.nothing(person.name)}
        </Note>
        <div className="mt-4 flex justify-end gap-2.5">
          <Button variant="outline" className="lg:h-[42px]" disabled={saving} onClick={onBack}>
            {text.cancel}
          </Button>
          <Button variant="outline" className={cn(darkButtonClass, 'lg:h-[42px]')} loading={saving} disabled={!ready} onClick={onSave}>
            <ButtonIcon name="check" />
            {text.save}
          </Button>
        </div>
      </HoursDialog>
    );
  }
  return (
    <div className="flex flex-1 flex-col">
      <BackLink label={text.back} onClick={onBack} />
      <AuthHeading title={title} description={description} />
      {list}
      <Callout tone="notice" title={text.nothingTitle} className="mt-4">
        {text.nothing(person.name)}
      </Callout>
      <StepActions>
        <Button fullWidth loading={saving} disabled={!ready} onClick={onSave}>
          <ButtonIcon name="check" />
          {text.save}
        </Button>
        <TextLink disabled={saving} onClick={onBack}>
          {text.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

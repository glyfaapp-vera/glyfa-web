import { Link, useLocation, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ActionRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { teamHoursCopy } from '@/data/teamHoursCopy';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { WEEKDAYS } from '@/services/businessTypes';
import { teamHoursApi, type HoursSaved, type PersonHours } from '@/services/teamHoursApi';
import { formatDay, summarizeWeekly, WEEKDAY_LONG, WEEKDAY_SHORT } from '../calendar/calendarRules';
import { Avatar } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { TickIllustration } from '../security/SecurityIcons';
import { StepActions } from '../shared/StepActions';
import { fullStepClass, Note, Tag, wideHeadingClass } from './HoursParts';
import { compactRange, isLeave, keptSummary, nextTimeOff, shortDay, shortSpan, sortedSummary, worksLine } from './hoursRules';
import { LockedHours } from './LockedHours';
import calendar from '@/assets/icons/calendar.svg';
import check from '@/assets/icons/check.svg';
import clock from '@/assets/icons/clock.svg';

const copy = teamHoursCopy.team;

// M-34.1, and 34.4 once someone's hours were saved. owner only
export function TeamHoursPage() {
  const { business } = useAppData();
  const { key } = useLocation();
  if (business.viewer.role === 'staff') return <LockedHours />;
  // Undo comes back here while the page is open, and has to load again
  return <OwnerTeamHoursPage key={key} />;
}

function OwnerTeamHoursPage() {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const saved = (useLocation().state as { saved?: HoursSaved } | null)?.saved;
  const { state, retry, showSkeleton, showContent } = useLoad<PersonHours[]>(() => teamHoursApi.getTeamHours());

  if (saved && !desktop) return <SavedStep saved={saved} />;

  // TODO(design): nothing is drawn behind Add time off, so it opens the M-15.5 block time page,
  // or the hours screens (with days off) while the backend only takes whole days
  const add = () => navigate(teamHoursApi.canBlockHours ? '/app/calendar/block' : '/app/calendar/hours');

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/team')} className="lg:mb-5" />
      <div className="mb-4 flex items-center justify-between gap-4 lg:mb-[18px]">
        <AuthHeading title={copy.title} description={copy.description} mobileDescription={copy.descriptionPhone} className={wideHeadingClass} />
        <Button className="hidden shrink-0 lg:inline-flex lg:h-10" onClick={add}>
          <ButtonIcon name="plus" />
          {copy.add}
        </Button>
      </div>
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : desktop ? (
        <SkeletonReveal>
          <TeamTable people={state.data} savedId={saved?.person.id} />
          <TableNote saved={saved} />
        </SkeletonReveal>
      ) : (
        <SkeletonReveal>
          <PhoneList people={state.data} />
          <Callout tone="info" title={copy.infoTitle} className="mt-4">
            {copy.info}
          </Callout>
          <Button fullWidth className="mt-5" onClick={add}>
            <ButtonIcon name="plus" />
            {copy.addPhone}
          </Button>
        </SkeletonReveal>
      )}
    </div>
  );
}

const hoursPath = (person: PersonHours) => `/app/team-hours/${person.id}`;
const nameOf = (person: PersonHours) => (person.role === 'owner' ? copy.you(person.name) : person.name);

function PhoneList({ people }: { people: PersonHours[] }) {
  const navigate = useNavigate();
  const today = dateKey(new Date());
  return (
    <ul className="flex flex-col gap-2.5">
      {people.map((person) => {
        const off = nextTimeOff(person, today);
        const leave = off && isLeave(off);
        const when = off && (leave ? copy.leave(shortSpan(off.from, off.to)) : copy.off(formatDay(off.from)));
        return (
          <li key={person.id}>
            <ActionRow
              title={nameOf(person)}
              description={[summarizeWeekly(person.weekly), when].filter(Boolean).join(' · ')}
              trailing={off ? <Tag tone="grey">{leave ? copy.onLeave : copy.offSoon}</Tag> : undefined}
              onClick={() => navigate(hoursPath(person))}
              className={person.role === 'owner' ? 'border-[#007782] bg-[#00f0ff] shadow-[inset_2.7px_4.5px_3.6px_#99f9ff] [&_span]:text-[#070b19]' : undefined}
            />
          </li>
        );
      })}
    </ul>
  );
}

function TeamTable({ people, savedId }: { people: PersonHours[]; savedId?: string }) {
  const today = dateKey(new Date());
  const head = 'h-[39px] text-[12px] font-semibold text-[#4c5b73]';
  return (
    <div className="overflow-hidden rounded-[20px] border border-[#dce2eb] bg-white">
      <table className="font-body w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th scope="col" className={cn(head, 'w-[150px] pl-5 text-left xl:w-[226px]')}>
              {copy.person}
            </th>
            {WEEKDAYS.map((day) => (
              <th key={day} scope="col" className={head}>
                <abbr title={WEEKDAY_LONG[day]} className="no-underline">
                  {WEEKDAY_SHORT[day]}
                </abbr>
              </th>
            ))}
            <th scope="col" className={cn(head, 'w-[140px] pl-1.5 pr-5 text-left')}>
              {copy.timeOff}
            </th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => {
            const off = nextTimeOff(person, today);
            return (
              <tr key={person.id} className={cn('relative h-[65px] border-t border-[#dce2eb] transition-colors', person.id === savedId ? 'bg-[#f6ff99]' : 'hover:bg-[#fdffe3]')}>
                <th scope="row" className="pl-5 text-left">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={person.name} className="h-9 w-9 text-[14.4px]" />
                    <span className="min-w-0">
                      <Link to={hoursPath(person)} className="block truncate text-[14px] font-semibold leading-[17px] text-[#070b19] after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[#070b19]">
                        {nameOf(person)}
                      </Link>
                      <span className="mt-px block truncate text-[12px] font-normal leading-[15px] text-[#4c5b73]">{person.role === 'owner' ? copy.owner : (person.title ?? copy.staff)}</span>
                    </span>
                  </span>
                </th>
                {WEEKDAYS.map((day) => {
                  const hours = person.weekly[day];
                  return (
                    <td key={day} className="text-center text-[12px] font-semibold leading-[15px]">
                      {hours.open ? (
                        <span className={cn('inline-block whitespace-nowrap rounded-[8px] px-1.5 py-1.5 text-[#070b19] xl:px-2', person.id === savedId ? 'bg-white' : 'bg-[#edf1f6]')}>{compactRange(hours.start, hours.end)}</span>
                      ) : (
                        <span className="text-[#4c5b73]">
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">{copy.dayOff}</span>
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="pl-1.5 pr-5">
                  {off ? (
                    isLeave(off) ? (
                      <Tag>{copy.leaveTag(shortSpan(off.from, off.to))}</Tag>
                    ) : (
                      <span className={cn('inline-flex rounded-full', person.id === savedId && 'ring-1 ring-[#070b19]/15')}>
                        <Tag tone="yellow">{copy.offTag(shortDay(off.from))}</Tag>
                      </span>
                    )
                  ) : (
                    <span className="text-[12px] text-[#4c5b73]">{copy.none}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TableNote({ saved }: { saved?: HoursSaved }) {
  const summary = saved && sortedSummary(saved.sorted);
  const kept = saved && keptSummary(saved);
  return kept ? (
    <Note icon={calendar} title={kept.title} className="mt-[18px]">
      {kept.body}
    </Note>
  ) : summary ? (
    <Note icon={check} title={summary.title} tone="green" className="mt-[18px]">
      {summary.body}
    </Note>
  ) : (
    <Note icon={clock} className="mt-[18px]">
      {copy.infoDesktop}
    </Note>
  );
}

// M-34.4 on phones. desktop goes back to the table with a toast
function SavedStep({ saved }: { saved: HoursSaved }) {
  const navigate = useNavigate();
  const { person, sorted } = saved;
  const text = teamHoursCopy.saved;
  const summary = sortedSummary(sorted);
  const kept = keptSummary(saved);
  return (
    <div className={cn(fullStepClass, 'text-center')}>
      <TickIllustration className="mb-3 h-[154px]" />
      <AuthHeading title={person.role === 'owner' ? text.titleOwn : text.title(person.name)} description={worksLine(person.name, person.weekly)} />
      {summary && (
        <Callout tone="success" title={summary.title} className="text-left">
          {summary.body}
        </Callout>
      )}
      {kept && (
        <Callout tone="notice" title={kept.title} className="text-left">
          {kept.body}
        </Callout>
      )}
      <StepActions>
        <Button fullWidth onClick={() => navigate('/app/team-hours', { replace: true, state: null })}>
          <ButtonIcon name="arrow-left" />
          {text.back}
        </Button>
      </StepActions>
    </div>
  );
}

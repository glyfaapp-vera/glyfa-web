import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { ActionRow, ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { calendarCopy } from '@/data/calendarCopy';
import { blockTimeCopy } from '@/data/slotCopy';
import { addDays, bookingSpan, breaksOn, dateKey, dayOffOn, fromMinutes, weekFrom, workingWindow } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { availabilityApi, type Availability, type CalendarBooking, type TeamPerson, type TimeBlock } from '@/services/availabilityApi';
import { ChipGroup } from '../services/ChipGroup';
import { formatDay, formatDaySpan, formatRange, formatShortTime, summarizeBreaks, summarizeWeekly } from './calendarRules';
import { MobileCalendar } from './mobile/MobileCalendar';
import { WeekNav, WeekStrip } from './WeekStrip';

const copy = calendarCopy.calendar;
const EVERYONE = 'everyone';
const NO_PEOPLE: TeamPerson[] = [];

type Load =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; people: TeamPerson[]; availability: Record<string, Availability> };

// phones get M-14; desktop keeps the M-16 layout until M-14 desktop is designed
export function CalendarPage() {
  return useIsDesktop() ? <DesktopCalendar /> : <MobileCalendar />;
}

function DesktopCalendar() {
  const navigate = useNavigate();
  const { business } = useAppData();
  const staff = business.viewer.role === 'staff';
  const [params, setParams] = useSearchParams();
  const today = dateKey(new Date());
  // back from Block time on the same week and day
  const [weekStart, setWeekStart] = useState(() => keyParam(params.get('week'), today) ?? today);
  const [selected, setSelected] = useState(() => keyParam(params.get('date'), today) ?? today);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [bookings, setBookings] = useState<CalendarBooking[] | null>(null);
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');

  const fetchPeople = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      const people = await availabilityApi.listPeople();
      const entries = await Promise.all(people.map(async (person) => [person.id, await availabilityApi.getAvailability(person.id)] as const));
      setLoad({ status: 'ready', people, availability: Object.fromEntries(entries) });
    } catch {
      setLoad({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    void fetchPeople();
  }, [fetchPeople]);

  const people = load.status === 'ready' ? load.people : NO_PEOPLE;
  // staff only ever see themselves
  const requested = params.get('who');
  const who: string | null = staff ? (people[0]?.id ?? null) : requested && people.some((person) => person.id === requested) ? requested : null;
  const days = weekFrom(weekStart);
  const weekEnd = days[6]!;

  useEffect(() => {
    if (load.status !== 'ready') return;
    let cancelled = false;
    setBookings(null);
    availabilityApi
      .getBookings(weekStart, weekEnd, who)
      .then((list) => !cancelled && setBookings(list))
      .catch(() => !cancelled && setBookings([]));
    // hand-made blocks (M-15.5). the calendar still works without them
    availabilityApi
      .getBlocks(weekStart, weekEnd, who)
      .then((list) => !cancelled && setBlocks(list))
      .catch(() => !cancelled && setBlocks([]));
    return () => {
      cancelled = true;
    };
  }, [load.status, weekStart, weekEnd, who]);

  const availability = load.status === 'ready' ? load.availability : {};
  const shown = useMemo(() => (who ? people.filter((person) => person.id === who) : people), [people, who]);
  const owner = people.find((person) => person.role === 'owner') ?? people[0];
  // Everyone falls back to the owner's hours
  const panelPerson = who ? availability[who] : owner ? availability[owner.id] : undefined;

  const working = (key: string) => shown.some((person) => availability[person.id] && workingWindow(availability[person.id]!, key));
  const dayBookings = (bookings ?? []).filter((booking) => bookingSpan(booking).key === selected).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  function shift(weeks: number) {
    const next = addDays(weekStart, weeks * 7);
    setWeekStart(next < today ? today : next);
    setSelected(next < today ? today : next);
  }

  function pickWho(value: string) {
    setParams(value === EVERYONE ? {} : { who: value }, { replace: true });
  }

  const blockPath = `/app/calendar/block?${new URLSearchParams({ ...(who ? { who } : {}), date: selected, week: weekStart })}`;

  const hoursPath = `/app/calendar/hours${who ? `?who=${who}` : ''}`;

  if (load.status === 'failed') {
    return (
      <div className="animate-step">
        <AuthHeading title={copy.title} description={copy.description} />
        <Callout tone="error" live>
          {copy.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4" onClick={() => void fetchPeople()}>
          {copy.retry}
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-step flex flex-col">
      <div className="flex items-start justify-between gap-4">
        <AuthHeading title={copy.title} description={<Responsive mobile={copy.description} desktop={copy.descriptionDesktop} />} />
        <div className="hidden shrink-0 gap-6 lg:flex">
          <Button variant="outline" className="w-[220px]" onClick={() => navigate(hoursPath)}>
            {copy.hoursAndDaysOff}
          </Button>
          <Button className="w-[180px]" onClick={() => navigate(blockPath)}>
            <ButtonIcon name="plus" />
            {blockTimeCopy.calendarButton}
          </Button>
        </div>
      </div>

      {load.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : (
        <SkeletonReveal>
          <div className="mb-4 flex items-center justify-between gap-6 lg:mb-6">
          {!staff && people.length > 1 && (
            <div className="-mx-4 min-w-0 flex-1 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
              <ChipGroup
                label={copy.whose}
                hideLabel
                options={[EVERYONE, ...people.map((person) => person.id)]}
                value={who ?? EVERYONE}
                onChange={pickWho}
                format={(id) => (id === EVERYONE ? copy.everyone : (people.find((person) => person.id === id)?.name ?? ''))}
                className="[&>div]:flex-nowrap [&_button]:shrink-0"
              />
            </div>
          )}
            {/* on phones it sits above the days instead */}
            <WeekNav start={weekStart} canGoEarlier={weekStart > today} onShift={shift} className="ml-auto hidden lg:flex" />
          </div>

          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
            <section className="lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-6">
              <WeekNav start={weekStart} canGoEarlier={weekStart > today} onShift={shift} className="mb-2.5 lg:hidden" />
              <WeekStrip
                start={weekStart}
                canGoEarlier={weekStart > today}
                onShift={shift}
                showNav={false}
                wide
                label={copy.title}
                onPick={setSelected}
                dayState={(key) => ({
                  selected: key === selected,
                  muted: !working(key),
                  dot: (bookings ?? []).some((booking) => bookingSpan(booking).key === key),
                })}
              />

              <div className="mt-3.5 flex items-center justify-between gap-3">
                <p className="font-body text-[15px] font-semibold text-[#0b0f19]">{dayLine(selected, shown, availability, Boolean(who))}</p>
                <div className="flex gap-2 lg:hidden">
                  <ChipLink onClick={() => navigate(hoursPath)}>{copy.hours}</ChipLink>
                  <ChipLink onClick={() => navigate(blockPath)}>{blockTimeCopy.calendarButton}</ChipLink>
                </div>
              </div>

              <DayTimeline
                dateKey={selected}
                bookings={bookings === null ? null : dayBookings}
                blocks={blocks.filter((block) => bookingSpan(block).key === selected)}
                people={shown}
                availability={availability}
                showStaff={!staff}
                // the owner gets the booking's activity (M-15.6), staff their booking page
                onOpen={(id) => navigate(staff ? `/app/bookings/${id}` : `/app/calendar/bookings/${id}`)}
              />
            </section>

            {panelPerson && (
              <aside className="hidden flex-col gap-3.5 rounded-[24px] border border-[#dce2eb] bg-white p-6 lg:flex">
                <h2 className="font-body text-[15px] font-semibold text-[#0b0f19]">{copy.thisWeek}</h2>
                <PanelRow title={copy.weekHours} text={summarizeWeekly(panelPerson.weekly)} />
                <PanelRow title={copy.weekBreak} text={summarizeBreaks(panelPerson.breaks, panelPerson.weekly, true)} />
                <WeekDaysOff days={days} people={shown} availability={availability} named={!who} />
                <Callout tone="info" title={copy.neverOfferedTitle}>
                  {copy.neverOfferedShort}
                </Callout>
              </aside>
            )}
          </div>
        </SkeletonReveal>
      )}
    </div>
  );
}

/** a "YYYY-MM-DD" from the URL, ignored when it's in the past */
function keyParam(value: string | null, today: string): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= today ? value : null;
}

function Responsive({ mobile, desktop }: { mobile: string; desktop: string }) {
  return (
    <>
      <span className="lg:hidden">{mobile}</span>
      <span className="hidden lg:inline">{desktop}</span>
    </>
  );
}

function dayLine(key: string, people: TeamPerson[], availability: Record<string, Availability>, single: boolean): string {
  const day = formatDay(key);
  const windows = people.map((person) => availability[person.id] && workingWindow(availability[person.id]!, key)).filter(Boolean) as { start: number; end: number }[];
  if (windows.length === 0) {
    const person = single ? people[0] : undefined;
    const off = person && availability[person.id] && dayOffOn(availability[person.id]!.daysOff, key);
    return copy.dayLine(day, off ? copy.dayOff(person.name) : copy.closed);
  }
  const start = fromMinutes(Math.min(...windows.map((window) => window.start)));
  const end = fromMinutes(Math.max(...windows.map((window) => window.end)));
  return single ? copy.dayLine(day, formatRange(start, end)) : copy.dayLineOpen(day, formatRange(start, end));
}

function PanelRow({ title, text, notice = false }: { title: string; text: string; notice?: boolean }) {
  return <ListRow title={title} description={text} className={cn(notice && 'border-[#1d2939]/70 bg-[#fefde8]')} />;
}

function ChipLink({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="font-head shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-[#d0d5dd] bg-white px-3 py-1 text-[12.5px] font-semibold text-[#0b0f19] transition hover:border-[#0b0f19] hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]"
    >
      {children}
    </button>
  );
}

function WeekDaysOff({ days, people, availability, named }: { days: string[]; people: TeamPerson[]; availability: Record<string, Availability>; named: boolean }) {
  const first = days[0]!;
  const last = days[days.length - 1]!;
  const lines = people.flatMap((person) =>
    (availability[person.id]?.daysOff ?? [])
      .filter((item) => item.to >= first && item.from <= last)
      .map((item) => `${formatDaySpan(item.from, item.to, '–')}${named ? ` · ${person.name}` : ''}`),
  );
  return <PanelRow title={copy.weekDaysOff} text={lines.length ? lines.join(', ') : copy.noDaysOffThisWeek} notice={lines.length > 0} />;
}

interface DayTimelineProps {
  dateKey: string;
  /** null while loading */
  bookings: CalendarBooking[] | null;
  /** hand-made blocks on this date */
  blocks: TimeBlock[];
  people: TeamPerson[];
  availability: Record<string, Availability>;
  showStaff: boolean;
  onOpen: (bookingId: string) => void;
}

// changing day is usually instant; the skeleton only shows when the day is slow to load
function DaySkeleton() {
  const { showSkeleton } = useSkeletonTiming(true);
  return showSkeleton ? <div className="mt-4"><ListRowsSkeleton rows={3} /></div> : null;
}

// one row per hour: a line when it's free, otherwise its bookings, breaks and blocks
function DayTimeline({ dateKey: key, bookings, blocks, people, availability, showStaff, onOpen }: DayTimelineProps) {
  if (bookings === null) return <DaySkeleton />;

  const windows = people.map((person) => availability[person.id] && workingWindow(availability[person.id]!, key)).filter(Boolean) as { start: number; end: number }[];
  const spans = bookings.map(bookingSpan);
  const blockSpans = blocks.map(bookingSpan);
  if (windows.length === 0 && bookings.length === 0) {
    return <p className="font-body mt-5 rounded-[12px] bg-[#f9fafb] px-4 py-6 text-center text-[14px] text-[#5b6475] lg:text-[13px]">{copy.noBookings}</p>;
  }

  // only breaks shared by everyone shown
  const breakLists = people.filter((person) => availability[person.id] && workingWindow(availability[person.id]!, key)).map((person) => breaksOn(availability[person.id]!, key));
  const shared = (breakLists[0] ?? []).filter((item) => breakLists.every((list) => list.some((other) => other.start === item.start && other.end === item.end)));

  const startHour = Math.floor(Math.min(...windows.map((window) => window.start), ...spans.map((span) => span.start)) / 60);
  const endHour = Math.ceil(Math.max(...windows.map((window) => window.end), ...spans.map((span) => span.end)) / 60);
  const hours = Array.from({ length: Math.max(endHour - startHour, 1) }, (_, index) => startHour + index);

  return (
    <ol className="mt-3.5 flex flex-col gap-2">
      {hours.map((hour) => {
        const inHour = bookings.filter((_, index) => Math.floor(spans[index]!.start / 60) === hour);
        const breaks = shared.filter((item) => Number(item.start.slice(0, 2)) === hour);
        const blocked = blocks.filter((_, index) => Math.floor(blockSpans[index]!.start / 60) === hour);
        const empty = inHour.length + breaks.length + blocked.length === 0;
        return (
          <li key={hour} className={cn('flex gap-4', empty ? 'items-center' : 'items-start')}>
            <span className={cn('font-body w-[52px] shrink-0 text-[13px] font-semibold text-[#4c5b73]', !empty && 'pt-3.5')}>{fromMinutes(hour * 60).replace(/^0/, '')}</span>
            {empty ? (
              <span aria-hidden="true" className="flex h-9 flex-1 items-center">
                <span className="h-px w-full bg-[#dce2eb]" />
              </span>
            ) : (
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {breaks.map((item) => (
                  <GreyRow key={item.id}>
                    {copy.breakRow(item.label, formatRange(item.start, item.end))}
                    <span className="hidden lg:inline"> · {copy.breakNotOffered}</span>
                  </GreyRow>
                ))}
                {blocked.map((block) => {
                  const span = blockSpans[blocks.indexOf(block)]!;
                  return (
                    <GreyRow key={block.id}>
                      {blockTimeCopy.calendarRow(blockTimeCopy.reasons[block.reason], formatRange(fromMinutes(span.start), fromMinutes(span.end)))}
                      {showStaff && ` · ${people.find((person) => person.id === block.staffId)?.name ?? ''}`}
                    </GreyRow>
                  );
                })}
                {inHour.map((booking) => (
                  <ActionRow
                    key={booking.id}
                    onClick={() => onOpen(booking.id)}
                    title={copy.bookingTitle(formatShortTime(booking.startsAt), booking.customerFirstName)}
                    description={copy.bookingLine(showStaff ? copy.bookingWith(booking.service, booking.staffName) : booking.service, formatShortTime(booking.endsAt))}
                    trailing={<Pill tone={booking.status === 'confirmed' ? 'success' : 'neutral'}>{copy.status[booking.status]}</Pill>}
                  />
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** breaks and blocks: never offered to customers */
function GreyRow({ children }: { children: ReactNode }) {
  return <p className="font-body rounded-[14px] border border-dashed border-[#c2cbd9] bg-[#edf1f6] px-4 py-3.5 text-[13px] text-[#4c5b73]">{children}</p>;
}

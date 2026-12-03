import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { calendarCopy } from '@/data/calendarCopy';
import { addDays, bookingSpan, breaksOn, dateKey, dayOffOn, fromMinutes, weekFrom, workingWindow } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { availabilityApi, type Availability, type CalendarBooking, type TeamPerson } from '@/services/availabilityApi';
import { ChipGroup } from '../services/ChipGroup';
import { formatDay, formatDaySpan, formatRange, formatShortTime, summarizeBreaks, summarizeWeekly } from './calendarRules';
import { WeekStrip } from './WeekStrip';

const copy = calendarCopy.calendar;
const EVERYONE = 'everyone';

type Load =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; people: TeamPerson[]; availability: Record<string, Availability> };

// M-16 Calendar: bookings by day. the owner sees everyone, staff see only their own.
// hours, breaks and days off open from here
export function CalendarPage() {
  const navigate = useNavigate();
  const { business } = useAppData();
  const staff = business.viewer.role === 'staff';
  const [params, setParams] = useSearchParams();
  const today = dateKey(new Date());
  const [weekStart, setWeekStart] = useState(today);
  const [selected, setSelected] = useState(today);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [bookings, setBookings] = useState<CalendarBooking[] | null>(null);
  const { showSkeleton } = useSkeletonTiming(load.status === 'loading');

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

  const people = load.status === 'ready' ? load.people : [];
  // staff only ever see themselves; the owner starts on Everyone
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
    return () => {
      cancelled = true;
    };
  }, [load.status, weekStart, weekEnd, who]);

  const availability = load.status === 'ready' ? load.availability : {};
  const shown = useMemo(() => (who ? people.filter((person) => person.id === who) : people), [people, who]);
  const owner = people.find((person) => person.role === 'owner') ?? people[0];
  // the "This week" panel shows one person's hours; Everyone shows the owner's, like the design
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
        <Button variant="outline" className="hidden shrink-0 lg:inline-flex" onClick={() => navigate(hoursPath)}>
          {copy.hoursAndDaysOff}
        </Button>
      </div>

      {load.status === 'loading' ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : (
        <>
          {!staff && people.length > 1 && (
            // phones: one scrolling row of chips, like the design
            <div className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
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

          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start lg:gap-5">
            <section className="lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-5">
              <WeekStrip
                start={weekStart}
                canGoEarlier={weekStart > today}
                onShift={shift}
                label={copy.title}
                onPick={setSelected}
                dayState={(key) => ({
                  selected: key === selected,
                  muted: !working(key),
                  dot: (bookings ?? []).some((booking) => bookingSpan(booking).key === key),
                })}
              />

              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="font-head text-[14px] font-semibold text-[#0b0f19] lg:text-[13px]">{dayLine(selected, shown, availability, Boolean(who))}</p>
                <button
                  type="button"
                  onClick={() => navigate(hoursPath)}
                  className="font-head rounded-full border-[1.5px] border-[#d0d5dd] bg-white px-3 py-1 text-[12.5px] font-semibold text-[#0b0f19] transition hover:border-[#0b0f19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] lg:hidden"
                >
                  {copy.hours}
                </button>
              </div>

              <DayTimeline
                dateKey={selected}
                bookings={bookings === null ? null : dayBookings}
                people={shown}
                availability={availability}
                showStaff={!staff}
                onOpen={(id) => navigate(`/app/bookings/${id}`)}
              />
            </section>

            {panelPerson && (
              <aside className="hidden flex-col gap-2.5 rounded-[20px] border border-[#e4e7ec] p-4 lg:flex">
                <h2 className="font-head text-[13px] font-semibold text-[#0b0f19]">{copy.thisWeek}</h2>
                <PanelRow title={copy.weekHours} text={summarizeWeekly(panelPerson.weekly)} />
                <PanelRow title={copy.weekBreak} text={summarizeBreaks(panelPerson.breaks, panelPerson.weekly, true)} />
                <WeekDaysOff days={days} people={shown} availability={availability} named={!who} />
                <Callout tone="info" title={copy.neverOfferedTitle}>
                  {copy.neverOfferedShort}
                </Callout>
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Responsive({ mobile, desktop }: { mobile: string; desktop: string }) {
  return (
    <>
      <span className="lg:hidden">{mobile}</span>
      <span className="hidden lg:inline">{desktop}</span>
    </>
  );
}

/** "Tue 17 Nov · 9:00 – 18:00", "Tue 17 Nov · Ngozi is off", "Sun 22 Nov · Closed" */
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
  return (
    <div className={cn('rounded-[12px] border px-3 py-2.5', notice ? 'border-[#1d2939]/70 bg-[#fefde8]' : 'border-[#e4e7ec] bg-white')}>
      <p className="font-body text-[12.5px] font-medium text-[#0b0f19]">{title}</p>
      <p className="font-body mt-0.5 text-[11.5px] leading-[1.45] text-[#5b6475]">{text}</p>
    </div>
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
  people: TeamPerson[];
  availability: Record<string, Availability>;
  showStaff: boolean;
  onOpen: (bookingId: string) => void;
}

/** hour lines for the working day, with bookings and breaks where they start */
function DayTimeline({ dateKey: key, bookings, people, availability, showStaff, onOpen }: DayTimelineProps) {
  if (bookings === null) return <div className="mt-4"><ListRowsSkeleton rows={3} /></div>;

  const windows = people.map((person) => availability[person.id] && workingWindow(availability[person.id]!, key)).filter(Boolean) as { start: number; end: number }[];
  const spans = bookings.map(bookingSpan);
  if (windows.length === 0 && bookings.length === 0) {
    return <p className="font-body mt-5 rounded-[12px] bg-[#f9fafb] px-4 py-6 text-center text-[14px] text-[#5b6475] lg:text-[13px]">{copy.noBookings}</p>;
  }

  // breaks everyone shown shares (one person: all of theirs)
  const breakLists = people.filter((person) => availability[person.id] && workingWindow(availability[person.id]!, key)).map((person) => breaksOn(availability[person.id]!, key));
  const shared = (breakLists[0] ?? []).filter((item) => breakLists.every((list) => list.some((other) => other.start === item.start && other.end === item.end)));

  const startHour = Math.floor(Math.min(...windows.map((window) => window.start), ...spans.map((span) => span.start)) / 60);
  const endHour = Math.ceil(Math.max(...windows.map((window) => window.end), ...spans.map((span) => span.end)) / 60);
  const hours = Array.from({ length: Math.max(endHour - startHour, 1) }, (_, index) => startHour + index);

  return (
    <ol className="mt-4">
      {hours.map((hour) => {
        const inHour = bookings.filter((_, index) => Math.floor(spans[index]!.start / 60) === hour);
        const breaks = shared.filter((item) => Number(item.start.slice(0, 2)) === hour);
        return (
          <li key={hour} className="flex gap-3 border-t border-[#f2f4f7] py-1.5">
            <span className="font-body w-10 shrink-0 pt-1 text-[11px] text-[#98a2b3]">{fromMinutes(hour * 60)}</span>
            <div className="flex min-h-[22px] min-w-0 flex-1 flex-col gap-1.5">
              {breaks.map((item) => (
                <p key={item.id} className="font-body rounded-[10px] border border-dashed border-[#d0d5dd] bg-[#f2f4f7] px-3 py-2 text-[12.5px] text-[#5b6475] lg:text-[11.5px]">
                  {copy.breakRow(item.label, formatRange(item.start, item.end))}
                  <span className="hidden lg:inline"> · {copy.breakNotOffered}</span>
                </p>
              ))}
              {inHour.map((booking) => (
                <button
                  key={booking.id}
                  type="button"
                  onClick={() => onOpen(booking.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#e4e7ec] bg-white px-3 py-2.5 text-left transition hover:border-[#0b0f19] hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]"
                >
                  <span className="min-w-0">
                    <span className="font-body block text-[14px] font-medium text-[#0b0f19] lg:text-[13px]">
                      {copy.bookingTitle(formatShortTime(booking.startsAt), booking.customerFirstName)}
                    </span>
                    <span className="font-body mt-0.5 block text-[12.5px] text-[#5b6475] lg:text-[11.5px]">
                      {showStaff ? copy.bookingWith(booking.service, booking.staffName) : booking.service}
                    </span>
                  </span>
                  <Pill tone={booking.status === 'confirmed' ? 'success' : 'neutral'}>{copy.status[booking.status]}</Pill>
                </button>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

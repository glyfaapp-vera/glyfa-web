import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { calendarCopy } from '@/data/calendarCopy';
import { addDays, bookingSpan, dateKey, weekFrom, workingWindow } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { availabilityApi, type Availability, type CalendarBooking, type TeamPerson, type TimeBlock } from '@/services/availabilityApi';
import { formatDay, formatWeekLabel } from '../calendarRules';
import { WeekStrip } from '../WeekStrip';
import { DayGrid, Legend } from './DayGrid';
import { businessClosed, formatHourRange, joinNames } from './mobileCalendarRules';
import { VisitSheet } from './VisitSheet';
import { WeekGrid, WeekList } from './WeekViews';
import arrowLeft from '@/assets/icons/arrow-left.svg';
import arrowRight from '@/assets/icons/arrow-right.svg';

const page = calendarCopy.calendar;
const copy = calendarCopy.mobile;
const EVERYONE = 'everyone';
const NO_PEOPLE: TeamPerson[] = [];

type Load =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; people: TeamPerson[]; availability: Record<string, Availability> };

type View = 'day' | 'week';

// M-14 on phones: owner sees everyone side by side, staff only their own visits
export function MobileCalendar() {
  const { business } = useAppData();
  const staff = business.viewer.role === 'staff';
  const [params, setParams] = useSearchParams();
  const today = dateKey(new Date());
  const [weekStart, setWeekStart] = useState(() => keyParam(params.get('week'), today) ?? today);
  const [selected, setSelected] = useState(() => keyParam(params.get('date'), today) ?? today);
  const [view, setView] = useState<View>('day');
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [bookings, setBookings] = useState<CalendarBooking[] | null>(null);
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [freeTimes, setFreeTimes] = useState<number | null>(null);
  const [openVisit, setOpenVisit] = useState<CalendarBooking | null>(null);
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
  const availability = useMemo(() => (load.status === 'ready' ? load.availability : {}), [load]);
  const requested = params.get('who');
  // staff only ever see themselves
  const who: string | null = staff ? (people[0]?.id ?? null) : requested && people.some((person) => person.id === requested) ? requested : null;
  const days = weekFrom(weekStart);
  const weekEnd = days[6]!;
  const shown = useMemo(() => (who ? people.filter((person) => person.id === who) : people), [people, who]);
  const single = shown.length === 1 ? shown[0]! : null;

  useEffect(() => {
    if (load.status !== 'ready') return;
    let cancelled = false;
    setBookings(null);
    availabilityApi
      .getBookings(weekStart, weekEnd, who)
      .then((list) => !cancelled && setBookings(list))
      .catch(() => !cancelled && setBookings([]));
    availabilityApi
      .getBlocks(weekStart, weekEnd, who)
      .then((list) => !cancelled && setBlocks(list))
      .catch(() => !cancelled && setBlocks([]));
    return () => {
      cancelled = true;
    };
  }, [load.status, weekStart, weekEnd, who]);

  // "6 free times left" under one person's day
  const singleId = single?.id ?? null;
  useEffect(() => {
    if (!singleId || view !== 'day') return;
    let cancelled = false;
    setFreeTimes(null);
    availabilityApi
      .getOpenTimes(singleId, selected)
      .then((times) => !cancelled && setFreeTimes(times.length))
      .catch(() => !cancelled && setFreeTimes(null));
    return () => {
      cancelled = true;
    };
  }, [singleId, selected, view, bookings]);

  const working = (key: string) => shown.some((person) => availability[person.id] && workingWindow(availability[person.id]!, key));
  // staff only get their own hours, so without opening hours they can't tell a closed day from their own day off
  const closed = (key: string) =>
    businessClosed(business.profile.hours, key, staff || people.some((person) => availability[person.id] && workingWindow(availability[person.id]!, key)));
  const onDay = (key: string) => (bookings ?? []).filter((booking) => bookingSpan(booking).key === key);
  const dayBookings = onDay(selected);
  const dayBlocks = blocks.filter((block) => bookingSpan(block).key === selected);

  function shift(weeks: number) {
    const next = addDays(weekStart, weeks * 7);
    const start = next < today ? today : next;
    setWeekStart(start);
    setSelected(start);
  }

  function pickWho(value: string) {
    setParams(value === EVERYONE ? {} : { who: value }, { replace: true });
  }

  function openDay(personId: string | null, key: string) {
    if (personId && !staff) pickWho(personId);
    setSelected(key);
    setView('day');
  }

  function shareLink() {
    const url = business.bookingPageUrl;
    // DESIGN-PENDING: M-17 owns the link. nothing to share until it exists
    if (!url) return;
    if (navigator.share) void navigator.share({ url }).catch(() => undefined);
    else void navigator.clipboard?.writeText(url);
  }

  const heading = staff ? (
    <AuthHeading title={copy.staffTitle} description={copy.staffDescription(business.ownerName)} />
  ) : (
    <AuthHeading title={page.title} description={page.description} />
  );

  if (load.status === 'failed') {
    return (
      <div className="animate-step">
        {heading}
        <Callout tone="error" live>
          {page.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4" onClick={() => void fetchPeople()}>
          {page.retry}
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-step flex flex-col">
      {heading}

      {load.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : (
        <SkeletonReveal>
          <div className="flex flex-col gap-3">
            {!staff && people.length > 1 && (
              <PeopleChips people={people} value={who ?? EVERYONE} onChange={pickWho} />
            )}

            <div className="flex items-center justify-between gap-3">
              <Segmented value={view} onChange={setView} />
              <WeekArrows start={weekStart} end={weekEnd} canGoEarlier={weekStart > today} onShift={shift} />
            </div>

            {view === 'day' ? (
              <>
                <WeekStrip
                  start={weekStart}
                  canGoEarlier={weekStart > today}
                  onShift={shift}
                  showNav={false}
                  label={page.title}
                  onPick={setSelected}
                  dayState={(key) => ({ selected: key === selected, muted: closed(key) || !working(key), dot: onDay(key).length > 0 })}
                />

                {bookings === null ? (
                  <DayLoading />
                ) : single ? (
                  <SingleDay
                    person={single}
                    staff={staff}
                    dateKey={selected}
                    isToday={selected === today}
                    availability={availability}
                    bookings={dayBookings}
                    blocks={dayBlocks}
                    closed={closed(selected)}
                    freeTimes={freeTimes}
                    onOpen={staff ? undefined : setOpenVisit}
                  />
                ) : dayBookings.length === 0 ? (
                  <EmptyDay dateKey={selected} people={shown} availability={availability} closed={closed(selected)} onShare={shareLink} />
                ) : (
                  <>
                    <DayGrid
                      dateKey={selected}
                      isToday={selected === today}
                      people={shown}
                      availability={availability}
                      bookings={dayBookings}
                      blocks={dayBlocks}
                      columns
                      onOpen={setOpenVisit}
                    />
                    <Legend />
                  </>
                )}
              </>
            ) : bookings === null ? (
              <DayLoading />
            ) : single ? (
              <WeekList days={days} today={today} person={single} availability={availability} bookings={bookings} closed={closed} onOpenDay={(key) => openDay(null, key)} />
            ) : (
              <WeekGrid days={days} today={today} people={shown} availability={availability} bookings={bookings} closed={closed} onOpenDay={openDay} />
            )}
          </div>
        </SkeletonReveal>
      )}

      <VisitSheet booking={openVisit} onClose={() => setOpenVisit(null)} />
    </div>
  );
}

interface SingleDayProps {
  person: TeamPerson;
  staff: boolean;
  dateKey: string;
  isToday: boolean;
  availability: Record<string, Availability>;
  bookings: CalendarBooking[];
  blocks: TimeBlock[];
  closed: boolean;
  freeTimes: number | null;
  onOpen?: (booking: CalendarBooking) => void;
}

// M-14.4 (owner picked one person) and M-14.6 (staff)
function SingleDay({ person, staff, dateKey: key, isToday, availability, bookings, blocks, closed, freeTimes, onOpen }: SingleDayProps) {
  const window = availability[person.id] ? workingWindow(availability[person.id]!, key) : null;
  return (
    <>
      {!staff && <p className="font-body text-[13px] font-semibold text-[#070b19]">{copy.personDay(person.name, copy.visits(bookings.length), formatDay(key))}</p>}
      {!window && bookings.length === 0 ? (
        <p className="font-body rounded-[12px] border border-dashed border-[#dce2eb] bg-white px-4 py-6 text-center text-[13px] font-semibold text-[#4c5b73]">
          {closed ? copy.closedDayOff : copy.timeOffAllDay}
        </p>
      ) : (
        <>
          <DayGrid dateKey={key} isToday={isToday} people={[person]} availability={availability} bookings={bookings} blocks={blocks} columns={false} onOpen={onOpen} />
          <Legend />
          {window && freeTimes !== null && <p className="font-body text-[13px] text-[#4c5b73]">{copy.freeTimes(freeTimes, formatHourRange(window.start, window.end, 'to'))}</p>}
        </>
      )}
      {!staff && window && (
        // DESIGN-PENDING: the owner's "book a visit" flow isn't designed yet
        <Button fullWidth className="mt-1 h-[50px] text-[14px]">
          <ButtonIcon name="plus" />
          {copy.bookWith(person.name)}
        </Button>
      )}
    </>
  );
}

// M-14.5. the illustration is still a placeholder in the design, so it's left out
function EmptyDay({ dateKey: key, people, availability, closed, onShare }: { dateKey: string; people: TeamPerson[]; availability: Record<string, Availability>; closed: boolean; onShare: () => void }) {
  const free = people.filter((person) => availability[person.id] && workingWindow(availability[person.id]!, key));
  const windows = free.map((person) => workingWindow(availability[person.id]!, key)!);
  const open = !closed && free.length > 0;
  return (
    <div className="flex flex-col gap-3.5 pt-1.5">
      <div className="flex flex-col items-center gap-2.5 text-center">
        <p className="font-head text-[18px] font-semibold text-[#070b19]">{copy.emptyTitle(formatDay(key))}</p>
        <p className="font-body text-[14px] text-[#4c5b73]">
          {open
            ? copy.emptyFree(
                joinNames(free.map((person) => person.name)),
                free.length > 1,
                formatHourRange(Math.min(...windows.map((item) => item.start)), Math.max(...windows.map((item) => item.end)), 'to'),
              )
            : copy.emptyClosed}
        </p>
      </div>
      {open && (
        <>
          <Button fullWidth className="h-[50px] text-[14px]" onClick={onShare}>
            <ButtonIcon name="share" />
            {copy.shareLink}
          </Button>
          {/* DESIGN-PENDING: the owner's "book a visit" flow isn't designed yet */}
          <Button variant="outline" fullWidth className="h-[50px] text-[14px]">
            <ButtonIcon name="plus" />
            {copy.bookVisit}
          </Button>
        </>
      )}
    </div>
  );
}

function PeopleChips({ people, value, onChange }: { people: TeamPerson[]; value: string; onChange: (value: string) => void }) {
  const options = [{ id: EVERYONE, name: page.everyone }, ...people];
  return (
    <div role="group" aria-label={page.whose} className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={cn(
              'font-body shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-[14px] font-semibold text-[#070b19] transition active:scale-95 motion-reduce:active:scale-100',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
              active ? 'border-2 border-[#070b19] bg-[#eeff00]' : 'border-[1.5px] border-[#dce2eb] bg-white hover:border-[#070b19]',
            )}
          >
            {option.name}
          </button>
        );
      })}
    </div>
  );
}

function Segmented({ value, onChange }: { value: View; onChange: (value: View) => void }) {
  return (
    <div role="group" aria-label={copy.dayOrWeek} className="flex shrink-0 gap-0.5 rounded-full border border-[#dce2eb] bg-white p-[3px]">
      {(['day', 'week'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={cn(
            'font-body rounded-full px-4 py-1.5 text-[13px] font-semibold transition',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-1',
            value === option ? 'bg-[#070b19] text-white' : 'text-[#4c5b73] hover:text-[#070b19]',
          )}
        >
          {option === 'day' ? copy.day : copy.week}
        </button>
      ))}
    </div>
  );
}

function WeekArrows({ start, end, canGoEarlier, onShift }: { start: string; end: string; canGoEarlier: boolean; onShift: (weeks: number) => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <ArrowButton icon={arrowLeft} label={copy.earlierLabel} disabled={!canGoEarlier} onClick={() => onShift(-1)} />
      <p className="font-body text-[14px] font-semibold text-[#070b19]" aria-live="polite">
        {formatWeekLabel(start, end)}
      </p>
      <ArrowButton icon={arrowRight} label={copy.laterLabel} onClick={() => onShift(1)} />
    </div>
  );
}

function ArrowButton({ icon, label, disabled, onClick }: { icon: string; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      // 18px icon, bigger tap area
      className="-m-2 rounded-full p-2 transition disabled:cursor-default disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
    >
      <img src={icon} alt="" aria-hidden="true" width={18} height={18} className="h-[18px] w-[18px]" />
    </button>
  );
}

function DayLoading() {
  const { showSkeleton } = useSkeletonTiming(true);
  return showSkeleton ? <ListRowsSkeleton rows={3} /> : null;
}

/** a "YYYY-MM-DD" from the URL, ignored when it's in the past */
function keyParam(value: string | null, today: string): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= today ? value : null;
}

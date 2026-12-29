import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { addDays, bookingSpan, dateKey, weekFrom, workingWindow } from '@/lib/availability';
import { availabilityApi, type Availability, type CalendarBooking, type TeamPerson, type TimeBlock } from '@/services/availabilityApi';
import { businessClosed } from './visitRules';

const NO_PEOPLE: TeamPerson[] = [];

type Load =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; people: TeamPerson[]; availability: Record<string, Availability> };

export type CalendarView = 'day' | 'week';

// M-14's data and state, shared by the phone and desktop layouts
export function useCalendar() {
  const navigate = useNavigate();
  const { business } = useAppData();
  const staff = business.viewer.role === 'staff';
  const [params, setParams] = useSearchParams();
  const today = dateKey(new Date());
  // back from Block time on the same week and day
  const [weekStart, setWeekStart] = useState(() => keyParam(params.get('week'), today) ?? today);
  const [selected, setSelected] = useState(() => keyParam(params.get('date'), today) ?? today);
  const [view, setView] = useState<CalendarView>('day');
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [bookings, setBookings] = useState<CalendarBooking[] | null>(null);
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [freeTimes, setFreeTimes] = useState<string[] | null>(null);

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

  // goes up after a visit was changed in its panel, so the week is read again
  const [version, setVersion] = useState(0);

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
  }, [load.status, weekStart, weekEnd, who, version]);

  // "6 free times left" beside one person's day
  const singleId = single?.id ?? null;
  useEffect(() => {
    if (!singleId || view !== 'day') return;
    let cancelled = false;
    setFreeTimes(null);
    availabilityApi
      .getOpenTimes(singleId, selected)
      .then((times) => !cancelled && setFreeTimes(times))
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

  function shift(weeks: number) {
    const next = addDays(weekStart, weeks * 7);
    const start = next < today ? today : next;
    setWeekStart(start);
    setSelected(start);
  }

  /** null = everyone */
  function pickWho(id: string | null) {
    setParams(id ? { who: id } : {}, { replace: true });
  }

  function openDay(personId: string | null, key: string) {
    if (personId && !staff) pickWho(personId);
    setSelected(key);
    setView('day');
  }

  function shareLink() {
    // owners have a page for it (M-17)
    if (!staff) {
      navigate('/app/booking-link/share');
      return;
    }
    const url = business.bookingPageUrl;
    if (!url) return;
    if (navigator.share) void navigator.share({ url }).catch(() => undefined);
    else void navigator.clipboard?.writeText(url);
  }

  return {
    status: load.status,
    retry: fetchPeople,
    reloadBookings: () => setVersion((n) => n + 1),
    staff,
    ownerName: business.ownerName,
    today,
    people,
    shown,
    single,
    who,
    pickWho,
    availability,
    days,
    weekStart,
    weekEnd,
    canGoEarlier: weekStart > today,
    shift,
    selected,
    setSelected,
    view,
    setView,
    openDay,
    /** null while loading */
    bookings,
    onDay,
    dayBookings: onDay(selected),
    dayBlocks: blocks.filter((block) => bookingSpan(block).key === selected),
    /** open start times on the selected day, for one person. null while loading */
    freeTimes,
    working,
    closed,
    shareLink,
  };
}

/** a "YYYY-MM-DD" from the URL, ignored when it's in the past */
function keyParam(value: string | null, today: string): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= today ? value : null;
}

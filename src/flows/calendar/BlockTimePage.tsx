import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { BLOCK_REASONS, blockTimeCopy } from '@/data/slotCopy';
import { dateKey, fromMinutes, weekFrom, workingWindow } from '@/lib/availability';
import { firstClash, formatMinutesAsClock, formatSlotTime, isoAt } from '@/lib/slots';
import { availabilityApi, type Availability, type BlockReason, type CalendarBooking, type TeamPerson } from '@/services/availabilityApi';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { ChipGroup } from '../services/ChipGroup';
import { StepperRow } from '../services/StepperRow';
import { formatDay, formatRange } from './calendarRules';
import { WeekStrip } from './WeekStrip';

const copy = blockTimeCopy;
const STEP = 15;
const DAY_END = 24 * 60;

type Load =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; people: TeamPerson[]; availability: Record<string, Availability>; bookings: CalendarBooking[] };

// M-15.5 and M-15.5a. opened from the calendar with ?who, ?date and ?week
export function BlockTimePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { business } = useAppData();
  const staff = business.viewer.role === 'staff';
  const [params] = useSearchParams();
  const today = dateKey(new Date());
  const weekStart = validKey(params.get('week')) ?? today;
  const days = weekFrom(weekStart);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  const [who, setWho] = useState<string | null>(params.get('who'));
  const [day, setDay] = useState(() => {
    const wanted = validKey(params.get('date'));
    return wanted && days.includes(wanted) ? wanted : days[0]!;
  });
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [reason, setReason] = useState<BlockReason>('training');
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [refused, setRefused] = useState<CalendarBooking | null>(null);
  const [attempt, setAttempt] = useState(0);
  usePageTitle(copy.title);
  const first = days[0]!;
  const last = days[6]!;

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: 'loading' });
    (async () => {
      try {
        const people = await availabilityApi.listPeople();
        const [entries, bookings] = await Promise.all([
          Promise.all(people.map(async (person) => [person.id, await availabilityApi.getAvailability(person.id)] as const)),
          availabilityApi.getBookings(first, last, staff ? (people[0]?.id ?? null) : null),
        ]);
        if (!cancelled) setLoad({ status: 'ready', people, availability: Object.fromEntries(entries), bookings });
      } catch {
        if (!cancelled) setLoad({ status: 'failed' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [first, last, staff, attempt]);

  const people = load.status === 'ready' ? load.people : [];
  // staff only block their own time
  const person = people.find((item) => item.id === who) ?? (staff ? people[0] : people.find((item) => item.role === 'staff') ?? people[0]);
  const availability = load.status === 'ready' && person ? load.availability[person.id] : undefined;
  const hours = availability ? workingWindow(availability, day) : null;
  const min = hours?.start ?? 0;
  const max = hours?.end ?? DAY_END;
  const theirBookings = useMemo(
    () => (load.status === 'ready' && person ? load.bookings.filter((booking) => booking.staffId === person.id && booking.status !== 'cancelled') : []),
    [load, person],
  );
  // starts on their first free hour, so the page doesn't open on an overlap
  const suggested = person ? firstFreeHour(person.id, day, min, max, theirBookings, day === today ? nowMinutes() : 0) : min;
  const from = Math.min(Math.max(range?.from ?? suggested, min), max - STEP);
  const to = Math.min(Math.max(range?.to ?? from + 60, from + STEP), max);
  const startsAt = isoAt(day, fromMinutes(from));
  const endsAt = isoAt(day, fromMinutes(to));
  const clash = person ? (firstClash({ staffId: person.id, startsAt, endsAt }, theirBookings) ?? refusedOn(refused, person.id, day)) : null;
  const notWorking = Boolean(person && availability && !hours);

  function pickPerson(id: string) {
    setWho(id);
    setRange(null);
    setRefused(null);
    setSaveFailed(false);
  }

  function pickDay(key: string) {
    setDay(key);
    setRange(null);
    setRefused(null);
    setSaveFailed(false);
  }

  function change(next: { from?: number; to?: number }) {
    setRange({ from: next.from ?? from, to: next.to ?? to });
    setRefused(null);
    setSaveFailed(false);
  }

  const backToCalendar = () =>
    navigate(`/app/calendar?${new URLSearchParams({ ...(person && !staff ? { who: person.id } : {}), date: day, week: weekStart })}`);

  async function submit() {
    if (!person || clash || notWorking) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      const result = await availabilityApi.blockTime(person.id, { startsAt, endsAt, reason });
      if (result.status === 'overlaps') {
        setRefused(result.booking);
        return;
      }
      toast({ tone: 'success', title: copy.saved(person.name, formatDay(day), formatRange(fromMinutes(from), fromMinutes(to))) });
      backToCalendar();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const heading = (
    <>
      <BackLink label={copy.back} onClick={backToCalendar} />
      <AuthHeading title={copy.title} description={copy.description} />
    </>
  );

  if (load.status === 'failed') {
    return (
      <div className="animate-step flex flex-col lg:max-w-[720px]">
        {heading}
        <Callout tone="error" live>
          {copy.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={() => setAttempt((count) => count + 1)}>
          {copy.retry}
        </Button>
      </div>
    );
  }

  if (load.status !== 'ready' || !person) {
    return (
      <div className="flex flex-col lg:max-w-[720px]">
        {heading}
        {showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
      </div>
    );
  }
  if (!showContent) return null;

  const blocked = Boolean(clash) || notWorking;

  return (
    <SkeletonReveal>
      <div className="flex flex-col lg:max-w-[720px]">
        {heading}
        {/* the design puts this in a card on desktop and runs it flat on phones */}
        <div className="flex flex-col gap-4 lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-8">
          <ChipGroup
            label={copy.who}
            options={people.map((item) => item.id)}
            value={person.id}
            onChange={pickPerson}
            format={(id) => people.find((item) => item.id === id)?.name ?? ''}
            className="[&_legend]:font-body [&_legend]:mb-4 [&_legend]:text-[15px]"
          />

          <WeekStrip
            start={weekStart}
            canGoEarlier={false}
            onShift={() => undefined}
            showNav={false}
            label={copy.day}
            onPick={pickDay}
            dayState={(key) => ({
              selected: key === day,
              muted: !workingWindow(load.availability[person.id]!, key),
              dot: theirBookings.some((booking) => dateKey(new Date(booking.startsAt)) === key),
              disabled: key < today,
            })}
          />

          <StepperRow labelClassName="font-body lg:text-[15px]" label={copy.from} value={from} min={min} max={max - STEP} step={STEP} format={formatMinutesAsClock} valueWidth={76} onChange={(value) => change({ from: value, to: Math.max(to, value + STEP) })} />
          <StepperRow labelClassName="font-body lg:text-[15px]" label={copy.to} value={to} min={from + STEP} max={max} step={STEP} format={formatMinutesAsClock} valueWidth={76} onChange={(value) => change({ to: value })} />

          {clash ? (
            <Callout tone="error" title={copy.overlapTitle} live>
              {copy.overlap(formatDay(dateKey(new Date(clash.startsAt))), formatSlotTime(clash.startsAt), clash.customerFirstName, clash.service)}
            </Callout>
          ) : notWorking ? (
            <Callout tone="error" live>
              {copy.notWorking(person.name)}
            </Callout>
          ) : (
            <ChipGroup
              label={copy.why}
              options={BLOCK_REASONS}
              value={reason}
              onChange={setReason}
              format={(value) => copy.reasons[value]}
              className="[&_legend]:font-body [&_legend]:mb-4 [&_legend]:text-[15px]"
            />
          )}

          {saveFailed && (
            <Callout tone="error" live>
              {copy.saveFailed}
            </Callout>
          )}

          <div className="flex flex-col gap-3 pt-2 lg:flex-row lg:items-center">
            <Button fullWidth className="lg:w-[260px]" disabled={blocked} loading={saving} onClick={() => void submit()}>
              <ButtonIcon name={blocked ? 'block-disabled' : 'block'} />
              {copy.submit}
            </Button>
            <TextLink className="lg:mx-0 lg:w-[200px] lg:text-[14px]" onClick={backToCalendar}>
              {copy.cancel}
            </TextLink>
          </div>
        </div>
      </div>
    </SkeletonReveal>
  );
}

/** the first free hour on the 15-minute grid from `notBefore`, then from the start of the day */
function firstFreeHour(staffId: string, key: string, min: number, max: number, bookings: CalendarBooking[], notBefore: number): number {
  for (const from of [Math.max(min, Math.ceil(notBefore / STEP) * STEP), min]) {
    for (let minute = from; minute + 60 <= max; minute += STEP) {
      const span = { staffId, startsAt: isoAt(key, fromMinutes(minute)), endsAt: isoAt(key, fromMinutes(minute + 60)) };
      if (!firstClash(span, bookings)) return minute;
    }
  }
  return min;
}

function nowMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

/** a clash the server found that this page's copy of the bookings missed */
function refusedOn(booking: CalendarBooking | null, staffId: string, key: string): CalendarBooking | null {
  return booking && booking.staffId === staffId && dateKey(new Date(booking.startsAt)) === key ? booking : null;
}

function validKey(value: string | null): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { dayOfMonth, formatDayKey, formatDayShortKey, formatLagosDayTime, formatLagosTime, lagosDateKey, monthOf, weekdayOf } from '@/lib/lagosTime';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import type { BookableService, BookingDay, OpenTime, Provider } from '@/services/customerBookingTypes';
import { customerBookingApi } from '@/services/customerBookingApi';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import { useBooking } from './bookingDraft';
import { aboutLength, endOf, groupTimes, payLine } from './bookingRules';
import { BookingBar, ContinueIcon, DarkButton, DesktopSteps, Icon, PhoneProgress, StepHeading, SummaryCard } from './BookingParts';
import { PersonAvatar } from './PersonAvatar';
import { useAfterNext } from './useAfterNext';
import { useDays, useProviders, useTimesAt } from './useBookingData';
import { useWaitlistChoice, waitlistRows, WaitlistCard, WaitlistSheet } from './WaitlistSheet';
import { canJoinWaitlist } from '@/services/waitlistApi';
import { waitlistCopy } from '@/data/waitlistCopy';
import history from '@/assets/icons/solar-history.svg';
import calendar from '@/assets/icons/solar-calendar.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import chevronLeft from '@/assets/icons/solar-chevron-left.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import user from '@/assets/icons/solar-user.svg';

const time = copy.time;

// C.4 / C.5, and C.2 on desktop where who and when share one page
export function TimeStep({ service }: { service: BookableService }) {
  const { business, draft, update, go, isDesktop } = useBooking();
  const toast = useToast();
  const afterNext = useAfterNext();
  const [saving, setSaving] = useState(false);
  const [joining, setJoining] = useState(false);
  const providers = useProviders(service.id);
  const days = useDays(service.id, draft.memberId);
  const openDays = useMemo(() => (days.state.status === 'ready' ? days.state.data.filter((day) => day.status !== 'closed') : []), [days.state]);
  const perPage = isDesktop ? 7 : 5;

  // land on the first day with a free time, unless one's already picked
  useEffect(() => {
    if (days.state.status !== 'ready' || !openDays.length) return;
    if (draft.date && openDays.some((day) => day.date === draft.date)) return;
    const first = openDays.find((day) => day.status === 'available') ?? openDays[0]!;
    update({ date: first.date, startsAt: null });
  }, [days.state.status, openDays, draft.date, update]);

  const selectedDay = openDays.find((day) => day.date === draft.date) ?? null;
  const people = providers.state.status === 'ready' ? providers.state.data : [];
  const person = people.find((item) => item.id === draft.memberId) ?? null;

  function pickPerson(memberId: string | null) {
    if (memberId !== draft.memberId) update({ memberId, date: null, startsAt: null });
  }

  const nextOpen = selectedDay ? (openDays.find((day) => day.date > selectedDay.date && day.status === 'available')?.date ?? null) : null;
  const picks = useWaitlistChoice(selectedDay?.date ?? '', nextOpen);
  // the waitlist card takes the times' place on desktop (30 Dec); phones get the sheet
  const joiningHere = joining && selectedDay !== null;

  async function next() {
    if (!draft.startsAt) return;
    if (!draft.rechoosing || !draft.attempt) {
      go('details');
      return;
    }
    // after a taken time: move the held booking, don't start another
    setSaving(true);
    try {
      const step = await customerBookingApi.chooseTime(draft.attempt, draft.startsAt, draft.memberId);
      update({ rechoosing: false });
      afterNext(step);
    } catch (error) {
      toast({ tone: 'error', title: copy.review.startFailed, description: requestErrorMessage(error) });
    }
    setSaving(false);
  }

  const startsAt = draft.startsAt;
  const ends = startsAt ? formatLagosTime(endOf(startsAt, service.minutes)) : null;
  const withWho = person ? copy.summary.withPerson(service.name, person.name) : copy.summary.withAnyone(service.name);
  const continueButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} disabled={!startsAt} loading={saving} onClick={() => void next()}>
      {copy.continue}
      <ContinueIcon />
    </DarkButton>
  );

  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-5 lg:gap-[22px]">
        <PhoneProgress step={3} />
        <DesktopSteps step={3} />
        <StepHeading title={time.title} desktopTitle={time.desktopTitle} desktopLine={time.desktopLine} />
        {isDesktop && <WhoChips people={people} picked={draft.memberId} onPick={pickPerson} />}

        {days.state.status === 'failed' ? (
          <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={days.retry} />
        ) : days.state.status === 'ready' ? (
          openDays.length === 0 ? (
            <p className="font-body text-[14px] text-[#666666]">{time.noTimes}</p>
          ) : (
            <>
              <DayStrip days={openDays} selected={draft.date} perPage={perPage} onPick={(date) => {
                  if (date === draft.date) return;
                  setJoining(false);
                  update({ date, startsAt: null });
                }} />
              {joiningHere && isDesktop ? (
                <WaitlistCard key={selectedDay.date} service={service} date={selectedDay.date} nextOpen={nextOpen} people={people} picks={picks} />
              ) : selectedDay && (
                <DayTimesPanel
                  slug={business.slug}
                  memberId={draft.memberId}
                  service={service}
                  day={selectedDay}
                  startsAt={startsAt}
                  onPick={(iso) => update({ startsAt: iso })}
                  onNextFree={(iso) => update({ date: lagosDateKey(iso), startsAt: iso })}
                  onJoin={
                    canJoinWaitlist
                      ? () => {
                          picks.reset();
                          setJoining(true);
                        }
                      : undefined
                  }
                  note={time.startTimes(service.name, aboutLength(service.minutes))}
                />
              )}
            </>
          )
        ) : (
          days.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
        )}
      </div>

      {joiningHere && !isDesktop && <WaitlistSheet service={service} date={selectedDay.date} nextOpen={nextOpen} people={people} picks={picks} onClose={() => setJoining(false)} />}
      {joiningHere ? (
        <SummaryCard
          rows={waitlistRows(service, picks.choice, people.find((item) => item.id === picks.memberId)?.name ?? null)}
          total=""
          totalLabel={waitlistCopy.summaryTotal}
          totalLine={waitlistCopy.nothingToPay}
          action={
            <DarkButton fullWidth onClick={picks.continueToDetails}>
              {copy.continue}
              <ContinueIcon />
            </DarkButton>
          }
        />
      ) : (
      <SummaryCard
        rows={[
          { icon: checkCircle, title: service.name, line: copy.services.meta(service.minutes, formatNaira(service.price)) },
          person ? { icon: user, title: person.name } : { icon: user, title: copy.who.anyone, line: startsAt ? copy.summary.pickedForYou : undefined },
          startsAt && ends ? { icon: calendar, title: formatLagosDayTime(startsAt), line: copy.summary.until(ends) } : { icon: calendar, title: copy.summary.when, empty: true },
        ]}
        total={formatNaira(service.price)}
        totalLine={payLine(service)}
        action={continueButton(true)}
      />
      )}
      <BookingBar
        title={startsAt ? `${formatDayKey(lagosDateKey(startsAt))} · ${formatLagosTime(startsAt)}` : time.pickATime}
        line={startsAt && ends ? `${withWho} · ${copy.summary.ends(ends)}` : withWho}
        action={continueButton(false)}
      />
    </>
  );
}

// desktop: who, as pills above the days
function WhoChips({ people, picked, onPick }: { people: Provider[]; picked: string | null; onPick: (id: string | null) => void }) {
  const chip = (on: boolean) =>
    cn(
      'font-body flex h-[42px] items-center gap-2 rounded-full py-[7px] pr-3.5 pl-[7px] text-[13px] transition-colors duration-200',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
      on ? 'bg-[#070b19] font-semibold text-white' : 'border border-[#e2e4e9] bg-white font-medium text-[#070b19] hover:border-[#a6abb2]',
    );
  return (
    <div className="flex flex-col gap-2.5">
      <p className="font-body text-[13px] font-medium text-[#666666]">{copy.who.label}</p>
      <div role="radiogroup" aria-label={copy.who.label} className="flex flex-wrap gap-2">
        <button type="button" role="radio" aria-checked={picked === null} onClick={() => onPick(null)} className={chip(picked === null)}>
          <span aria-hidden="true" className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#eeff00] text-[12px] font-semibold text-[#070b19]">
            A
          </span>
          {copy.who.anyone}
        </button>
        {people.map((person) => (
          <button key={person.id} type="button" role="radio" aria-checked={picked === person.id} onClick={() => onPick(person.id)} className={chip(picked === person.id)}>
            <PersonAvatar person={person} className="h-[26px] w-[26px] text-[11px]" />
            {person.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DayStrip({ days, selected, perPage, onPick }: { days: BookingDay[]; selected: string | null; perPage: number; onPick: (date: string) => void }) {
  const selectedIndex = Math.max(0, days.findIndex((day) => day.date === selected));
  const [page, setPage] = useState(() => Math.floor(selectedIndex / perPage));
  // follow the picked day when it's moved from outside (the next free time)
  useEffect(() => setPage(Math.floor(selectedIndex / perPage)), [selectedIndex, perPage]);
  const pages = Math.max(1, Math.ceil(days.length / perPage));
  const shown = days.slice(page * perPage, page * perPage + perPage);
  const month = shown[0] ? monthOf(shown[0].date) : '';
  const arrow = 'h-8 w-8 rounded-full border border-[#e2e4e9] px-0 lg:h-8 disabled:opacity-40';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <p className="font-body flex-1 text-[15px] font-semibold text-[#070b19]">{month}</p>
        <p className="font-body hidden text-[12px] text-[#666666] italic lg:block">{time.lagos}</p>
        <div className="flex gap-2 lg:ml-3">
          <Button variant="outline" aria-label={time.previous} title={time.previous} disabled={page === 0} className={arrow} onClick={() => setPage((p) => Math.max(0, p - 1))}>
            <Icon src={chevronLeft} className="h-4 w-4" />
          </Button>
          <Button variant="outline" aria-label={time.next} title={time.next} disabled={page >= pages - 1} className={arrow} onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>
            <Icon src={chevronRight} className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div role="radiogroup" aria-label={month} className="grid gap-2 lg:gap-2.5" style={{ gridTemplateColumns: `repeat(${perPage}, minmax(0, 1fr))` }}>
        {shown.map((day) => {
          const on = day.date === selected;
          const full = day.status === 'full';
          return (
            <button
              key={day.date}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${formatDayKey(day.date)}${full ? `, ${time.full}` : ''}`}
              onClick={() => onPick(day.date)}
              className={cn(
                'font-body flex h-[78px] flex-col items-center justify-center rounded-[18px] transition-colors duration-200 lg:h-20',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
                on ? 'bg-[#070b19]' : full ? 'border border-[#e2e4e9] bg-[#f4f5f7]' : 'border border-[#e2e4e9] bg-white hover:border-[#a6abb2]',
              )}
            >
              <span className={cn('text-[12px] font-medium', on ? 'text-white' : 'text-[#666666]')}>{weekdayOf(day.date)}</span>
              <span className={cn('mt-1 text-[18px] leading-[22px] font-semibold', on ? 'text-white' : full ? 'text-[#a6abb2]' : 'text-[#070b19]')}>{dayOfMonth(day.date)}</span>
              {full ? (
                <span className={cn('mt-1 text-[10px] font-medium', on ? 'text-white' : 'text-[#666666]')}>{time.full}</span>
              ) : (
                <span aria-hidden="true" className={cn('mt-1 h-1.5 w-1.5 rounded-full', on ? 'bg-[#eeff00]' : 'bg-[#070b19]')} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DayTimesPanel({
  slug,
  memberId,
  service,
  day,
  startsAt,
  onPick,
  onNextFree,
  onJoin,
  note,
}: {
  slug: string;
  memberId: string | null;
  service: Pick<BookableService, 'id'>;
  day: BookingDay;
  startsAt: string | null;
  onPick: (iso: string) => void;
  onNextFree: (iso: string) => void;
  /** M-21.1, on the booking steps only */
  onJoin?: () => void;
  /** under the times (C.4: they're start times) */
  note?: string;
}) {
  const times = useTimesAt(slug, service.id, memberId, day.status === 'full' ? null : day.date);

  if (day.status === 'full') return <FullDay day={day} onNextFree={onNextFree} onJoin={onJoin} />;
  if (times.state.status === 'failed') return <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={times.retry} />;
  if (times.state.status !== 'ready') return times.showSkeleton ? <ListRowsSkeleton rows={2} withPill={false} /> : null;
  if (!times.state.data.times.some((item) => item.available)) return <FullDay day={{ ...day, status: 'full' }} onNextFree={onNextFree} onJoin={onJoin} />;

  const { morning, afternoon } = groupTimes(times.state.data.times);
  return (
    <div className="flex flex-col gap-5 lg:gap-[22px]">
      {morning.length > 0 && <TimeGroup label={time.morning} times={morning} startsAt={startsAt} onPick={onPick} />}
      {afternoon.length > 0 && <TimeGroup label={time.afternoon} times={afternoon} startsAt={startsAt} onPick={onPick} />}
      {note && <p className="font-body text-[12px] text-[#666666] italic">{note}</p>}
    </div>
  );
}

function TimeGroup({ label, times, startsAt, onPick }: { label: string; times: OpenTime[]; startsAt: string | null; onPick: (iso: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2.5">
      <p className="font-body text-[13px] font-medium text-[#666666]">{label}</p>
      <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-[repeat(auto-fill,118px)]">
        {times.map((item) => {
          const on = item.startsAt === startsAt;
          return (
            <button
              key={item.startsAt}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!item.available}
              aria-label={item.available ? undefined : `${formatLagosTime(item.startsAt)}, ${time.taken}`}
              onClick={() => onPick(item.startsAt)}
              className={cn(
                'font-body h-11 rounded-[14px] text-[14px] transition-colors duration-200 lg:h-[46px]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
                on
                  ? 'bg-[#070b19] font-semibold text-white'
                  : item.available
                    ? 'border border-[#e2e4e9] bg-white font-medium text-[#070b19] hover:border-[#a6abb2]'
                    : 'cursor-not-allowed bg-[#f4f5f7] font-medium text-[#a6abb2] lg:border lg:border-[#e2e4e9] lg:bg-white',
              )}
            >
              {formatLagosTime(item.startsAt)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// C.5 / M-21.1: nothing left that day, with the waitlist when the page offers it
function FullDay({ day, onNextFree, onJoin }: { day: BookingDay; onNextFree: (iso: string) => void; onJoin?: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="font-body flex flex-col items-center gap-3.5 rounded-[24px] bg-[#f4f5f7] px-5 py-[22px] text-center">
        <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white">
          <Icon src={calendar} className="h-6 w-6" />
        </span>
        <p className="text-[16px] font-semibold text-[#070b19]">{time.fullTitle(formatDayShortKey(day.date))}</p>
        <p className="text-[14px] leading-5 text-[#666666]">{onJoin ? waitlistCopy.fullBody : time.fullBody}</p>
        {onJoin && (
          <Button variant="outline" fullWidth className="h-12 rounded-[16px] border border-[#e2e4e9] bg-white text-[15px] lg:h-12 lg:text-[15px]" onClick={onJoin}>
            <Icon src={history} />
            {waitlistCopy.join}
          </Button>
        )}
      </div>
      {day.nextFreeAt && (
        <div className="font-body flex items-center gap-3 rounded-[20px] bg-[#faffcc] px-[18px] py-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-[#666666]">{time.nextFree}</p>
            <p className="mt-0.5 text-[15px] font-semibold text-[#070b19]">{formatLagosDayTime(day.nextFreeAt)}</p>
          </div>
          <DarkButton className="h-[34px] rounded-[12px] px-3.5 text-[13px] lg:h-[34px] lg:text-[13px]" onClick={() => onNextFree(day.nextFreeAt!)}>
            {time.pick}
            <Icon src={arrowRight} className="h-4 w-4" />
          </DarkButton>
        </div>
      )}
    </div>
  );
}

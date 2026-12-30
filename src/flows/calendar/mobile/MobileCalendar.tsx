import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { calendarCopy } from '@/data/calendarCopy';
import { workingWindow } from '@/lib/availability';
import type { Availability, CalendarBooking, TeamPerson, TimeBlock } from '@/services/availabilityApi';
import { DayLoading, PeopleChips, ViewSwitch, WeekArrows } from '../CalendarControls';
import { formatDay, formatWeekLabel } from '../calendarRules';
import { DayGrid, Legend } from '../DayGrid';
import { useCalendar } from '../useCalendar';
import { formatHourRange, joinNames } from '../visitRules';
import { WeekStrip } from '../WeekStrip';
import { WeekGrid, WeekList } from './WeekViews';
import { useWaitlistCount, WaitlistChip } from '../../waitlist/OwnerWaitlist';

const page = calendarCopy.calendar;
const copy = calendarCopy.visitCalendar;

// M-14 on phones: owner sees everyone side by side, staff only their own visits
export function MobileCalendar() {
  const calendar = useCalendar();
  const navigate = useNavigate();
  const { staff, today, people, shown, single, who, availability, days, selected, view, bookings, dayBookings, dayBlocks, freeTimes, closed, working, onDay, openDay, shift } = calendar;
  // M-19: a visit opens as its own page
  const openVisit = (booking: CalendarBooking) => navigate(`/app/calendar/visit/${booking.id}`);
  const waiting = useWaitlistCount(selected, !staff && view === 'day');
  const { showSkeleton, showContent } = useSkeletonTiming(calendar.status === 'loading');

  const heading = staff ? (
    <AuthHeading title={copy.staffTitle} description={copy.staffDescription(calendar.ownerName)} />
  ) : (
    <AuthHeading title={page.title} description={page.description} />
  );

  if (calendar.status === 'failed') {
    return (
      <div className="animate-step">
        {heading}
        <Callout tone="error" live>
          {page.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4" onClick={() => void calendar.retry()}>
          {page.retry}
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-step flex flex-col">
      <div className="relative">
        {heading}
        {/* M-14.1: top right, opposite the title */}
        <div className="absolute top-0 right-0">
          <WaitlistChip date={selected} count={waiting} onOpen={() => navigate(`/app/calendar/waitlist/${selected}`)} />
        </div>
      </div>

      {calendar.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : (
        <SkeletonReveal>
          <div className="flex flex-col gap-3">
            {!staff && people.length > 1 && (
              <PeopleChips people={people} value={who} onChange={calendar.pickWho} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" />
            )}

            <div className="flex items-center justify-between gap-3">
              <ViewSwitch value={view} onChange={calendar.setView} />
              <WeekArrows label={formatWeekLabel(calendar.weekStart, calendar.weekEnd)} canGoEarlier={calendar.canGoEarlier} onShift={shift} />
            </div>

            {view === 'day' ? (
              <>
                <WeekStrip
                  start={calendar.weekStart}
                  canGoEarlier={calendar.canGoEarlier}
                  onShift={shift}
                  showNav={false}
                  label={page.title}
                  onPick={calendar.setSelected}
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
                    freeTimes={freeTimes?.length ?? null}
                    onOpen={staff ? undefined : openVisit}
                  />
                ) : dayBookings.length === 0 ? (
                  <EmptyDay dateKey={selected} people={shown} availability={availability} closed={closed(selected)} onShare={calendar.shareLink} />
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
                      onOpen={openVisit}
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

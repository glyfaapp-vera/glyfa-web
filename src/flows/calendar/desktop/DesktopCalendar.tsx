import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { calendarCopy } from '@/data/calendarCopy';
import type { CalendarBooking } from '@/services/availabilityTypes';
import { DayLoading, PeopleChips, ViewSwitch, WeekArrows } from '../CalendarControls';
import { formatDaySpan } from '../calendarRules';
import { DayGrid, Legend } from '../DayGrid';
import { useCalendar } from '../useCalendar';
import { DayTabs } from './DayTabs';
import { EmptyDayCard, FreeTimesPanel, NotWorkingCard, TodayPanel } from './DayPanels';
import { VisitDrawer } from './VisitDrawer';
import { useWaitlistCount, WaitlistChip, WaitlistDrawer } from '../../waitlist/OwnerWaitlist';
import { WeekTable, WeekTimeline } from './WeekViews';

const page = calendarCopy.calendar;
const copy = calendarCopy.visitCalendar;

const CARD = 'rounded-[20px] border border-[#dce2eb] bg-white p-5';
const HEADER_BUTTON = 'h-10 lg:h-10';

// M-14 on desktop: owner sees everyone side by side, staff only their own visits
export function DesktopCalendar() {
  const navigate = useNavigate();
  const calendar = useCalendar();
  const { staff, today, people, shown, single, who, availability, days, selected, view, bookings, dayBookings, dayBlocks, freeTimes, closed, onDay } = calendar;
  const [openVisit, setOpenVisit] = useState<CalendarBooking | null>(null);
  const [waitlistDay, setWaitlistDay] = useState<string | null>(null);
  const waiting = useWaitlistCount(selected, !staff && view === 'day');
  const { showSkeleton, showContent } = useSkeletonTiming(calendar.status === 'loading');
  const isToday = selected === today;

  // the owner gets the details panel (M-14.2), staff their own booking page
  const open = (booking: CalendarBooking) => (staff ? navigate(`/app/bookings/${booking.id}`) : setOpenVisit(booking));

  const heading = (
    <AuthHeading
      title={staff ? copy.staffTitle : page.title}
      description={staff ? copy.staffDescription(calendar.ownerName) : page.description}
      className="mb-0 lg:mb-0 [&_h1]:text-[28px] [&>p]:mt-1 [&>p]:text-[15px]"
    />
  );

  if (calendar.status === 'failed') {
    return (
      <div className="animate-step flex flex-col gap-4">
        {heading}
        <Callout tone="error" live>
          {page.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth onClick={() => void calendar.retry()}>
          {page.retry}
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-step flex flex-col gap-[18px] pt-2">
      <div className="flex items-center justify-between gap-4">
        {heading}
        {!staff && (
          <div className="flex shrink-0 gap-3">
            <Button variant="outline" className={HEADER_BUTTON} onClick={calendar.shareLink}>
              <ButtonIcon name="share" />
              {copy.shareLink}
            </Button>
            {/* one person's day has its own button beside the free times */}
            {!(single && view === 'day') && (
              // DESIGN-PENDING: the owner's "book a visit" flow isn't designed yet
              <Button className={HEADER_BUTTON}>
                <ButtonIcon name="plus" />
                {copy.bookVisit}
              </Button>
            )}
          </div>
        )}
      </div>

      {calendar.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : (
        <SkeletonReveal>
          <div className="flex flex-col gap-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {staff ? (
                <p className="font-body text-[14px] text-[#4c5b73]">{single && (single.title ? copy.personAndTitle(single.name, single.title) : single.name)}</p>
              ) : (
                people.length > 1 && <PeopleChips people={people} value={who} onChange={calendar.pickWho} className="flex-wrap" />
              )}
              <div className="ml-auto flex items-center gap-3">
                <ViewSwitch wide value={view} onChange={calendar.setView} />
                <WeekArrows wide label={formatDaySpan(calendar.weekStart, calendar.weekEnd, '–')} canGoEarlier={calendar.canGoEarlier} onShift={calendar.shift} />
              </div>
            </div>

            {view === 'day' && (
              <div className="flex flex-wrap items-center gap-3">
                <DayTabs days={days} selected={selected} onPick={calendar.setSelected} muted={(key) => closed(key) || !calendar.working(key)} busy={(key) => onDay(key).length > 0} />
                <WaitlistChip date={selected} count={waiting} onOpen={() => setWaitlistDay(selected)} />
              </div>
            )}

            {bookings === null ? (
              <DayLoading />
            ) : view === 'week' ? (
              single ? (
                <WeekTimeline days={days} today={today} person={single} availability={availability} bookings={bookings} closed={closed} onOpenDay={(key) => calendar.openDay(null, key)} onOpen={open} />
              ) : (
                <WeekTable days={days} today={today} people={shown} availability={availability} bookings={bookings} closed={closed} onOpenDay={calendar.openDay} />
              )
            ) : single ? (
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_372px]">
                {calendar.working(selected) || dayBookings.length > 0 ? (
                  <section className={CARD}>
                    <DayGrid wide dateKey={selected} isToday={isToday} people={[single]} availability={availability} bookings={dayBookings} blocks={dayBlocks} columns={false} onOpen={open} />
                    <div className="mt-3.5">
                      <Legend wide />
                    </div>
                  </section>
                ) : (
                  <NotWorkingCard closed={closed(selected)} />
                )}
                {staff ? (
                  <TodayPanel dateKey={selected} isToday={isToday} bookings={dayBookings} freeTimes={freeTimes} />
                ) : (
                  <FreeTimesPanel person={single} dateKey={selected} availability={availability[single.id]} bookings={dayBookings} freeTimes={freeTimes} closed={closed(selected)} />
                )}
              </div>
            ) : (
              <section className={`${CARD} relative`}>
                <DayGrid wide dateKey={selected} isToday={isToday} people={shown} availability={availability} bookings={dayBookings} blocks={dayBlocks} columns onOpen={open} />
                {dayBookings.length === 0 ? (
                  <EmptyDayCard dateKey={selected} people={shown} availability={availability} closed={closed(selected)} onShare={calendar.shareLink} />
                ) : (
                  <div className="mt-3.5">
                    <Legend wide />
                  </div>
                )}
              </section>
            )}
          </div>
        </SkeletonReveal>
      )}

      <WaitlistDrawer date={waitlistDay} onClose={() => setWaitlistDay(null)} />
      <VisitDrawer
        booking={openVisit}
        onClose={() => {
          setOpenVisit(null);
          calendar.reloadBookings();
        }}
      />
    </div>
  );
}

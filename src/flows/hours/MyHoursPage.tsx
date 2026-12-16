import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { Callout } from '@/components/ui/Callout';
import { ListRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { teamHoursCopy, TIME_OFF_REASONS } from '@/data/teamHoursCopy';
import { dateKey, fromMinutes, weekFrom, workingWindow } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatMinutesAsClock } from '@/lib/slots';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import type { CalendarBooking } from '@/services/availabilityTypes';
import { WEEKDAYS } from '@/services/businessTypes';
import { teamHoursApi, type PersonHours, type TimeOff, type TimeOffDraft } from '@/services/teamHoursApi';
import { formatDay, summarizeWeekly, WEEKDAY_SHORT } from '../calendar/calendarRules';
import { WeekStrip } from '../calendar/WeekStrip';
import { RateChips } from '../commission/RateParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { StepperRow } from '../services/StepperRow';
import { StepActions } from '../shared/StepActions';
import { BookingRow, fullStepClass, HoursDialog, Note, Tag, wideHeadingClass } from './HoursParts';
import { compactRange, isLeave, timeOffDay, timeOffWhen } from './hoursRules';
import arrowRight from '@/assets/icons/arrow-right.svg';
import calendar from '@/assets/icons/calendar.svg';
import lock from '@/assets/icons/lock.svg';

const copy = teamHoursCopy.mine;
const block = teamHoursCopy.block;
const PATH = '/app/my-hours';
const STEP = 30;

// M-34.5 with 34.6 and 34.6a on top: pages on phones, pop-ups on desktop
export function MyHoursPage() {
  const { business } = useAppData();
  const { step } = useParams();
  // owners change their own hours in Team hours
  if (business.viewer.role === 'owner') return <Navigate to="/app/team-hours" replace />;
  if (step && step !== 'block' && step !== 'bookings') return <NotFoundPage embedded />;
  return <MyHours ownerName={business.ownerName} />;
}

interface Draft {
  date: string;
  part: boolean;
  /** minutes */
  from: number;
  to: number;
  reason: TimeOffDraft['reason'];
}

const toRequest = ({ date, part, from, to, reason }: Draft): TimeOffDraft => ({ date, reason, ...(part ? { start: fromMinutes(from), end: fromMinutes(to) } : {}) });

/** their working hours on a date, null when they're off */
function windowOn(me: PersonHours, key: string) {
  const daysOff = me.timeOff.filter((item) => item.status === 'blocked' && !item.start).map(({ id, from, to }) => ({ id, from, to, reason: 'other' as const }));
  return workingWindow({ memberId: me.id, weekly: me.weekly, breaks: me.breaks, daysOff }, key);
}

function startDraft(me: PersonHours, days: readonly string[], today: string): Draft {
  const date = days.find((key) => key > today && windowOn(me, key)) ?? days[0]!;
  const start = windowOn(me, date)?.start ?? 9 * 60;
  return { date, part: false, from: start, to: start + 60, reason: 'leave' };
}

function MyHours({ ownerName }: { ownerName: string }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { step } = useParams();
  const { state, retry, showSkeleton, showContent } = useLoad<PersonHours>(() => teamHoursApi.getMyHours());
  const [today] = useState(() => dateKey(new Date()));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [busy, setBusy] = useState(false);

  const me = state.status === 'ready' ? state.data : null;
  if (me && step && !me.canBlockOwnTime) return <Navigate to={PATH} replace />;
  if (step === 'bookings' && (!draft || bookings.length === 0)) return <Navigate to={PATH} replace />;

  const current = me && (draft ?? startDraft(me, weekFrom(today), today));
  const close = () => {
    setDraft(null);
    setBookings([]);
    navigate(PATH, { replace: true });
  };

  async function submit() {
    if (!current) return;
    setBusy(true);
    try {
      const request = toRequest(current);
      const result = await teamHoursApi.blockMyTime(request);
      if (result.status === 'has-bookings') {
        setDraft(current);
        setBookings(result.bookings);
        navigate(`${PATH}/bookings`);
      } else {
        toast({ title: block.saved(whenOf(request)) });
        close();
        retry();
      }
    } catch (error) {
      toast({ tone: 'error', title: block.failed, description: requestErrorMessage(error) });
    }
    setBusy(false);
  }

  async function send() {
    if (!current) return;
    setBusy(true);
    try {
      await teamHoursApi.requestTimeOff(toRequest(current));
      toast({ title: teamHoursCopy.ownClash.sent(ownerName) });
      close();
      retry();
    } catch (error) {
      toast({ tone: 'error', title: teamHoursCopy.ownClash.failed, description: requestErrorMessage(error) });
    }
    setBusy(false);
  }

  const form = me && current && step === 'block' && <BlockStep me={me} today={today} draft={current} busy={busy} desktop={desktop} onChange={setDraft} onSubmit={() => void submit()} onClose={close} />;
  const clash = current && step === 'bookings' && <BookingsStep date={current.date} bookings={bookings} ownerName={ownerName} busy={busy} desktop={desktop} onSend={() => void send()} onBack={() => navigate(`${PATH}/block`, { replace: true })} />;
  if (!desktop && (form || clash)) {
    return (
      <div key={step} className={fullStepClass}>
        {form || clash}
      </div>
    );
  }

  const canBlock = me?.canBlockOwnTime ?? true;
  const description = copy.description(ownerName, canBlock);
  return (
    <div className="animate-step flex flex-col lg:pt-2">
      {/* the desktop design has none, it's a screen of its own there */}
      <BackLink label={copy.back} onClick={() => navigate('/app/calendar')} className="lg:hidden" />
      <div className="mb-4 flex items-center justify-between gap-4 lg:mb-[18px]">
        <AuthHeading title={copy.title} description={description} mobileDescription={me ? copy.descriptionPhone(me.name, description) : description} className={wideHeadingClass} />
        {canBlock && (
          <Button className="hidden shrink-0 lg:inline-flex lg:h-10" onClick={() => navigate(`${PATH}/block`)}>
            <ButtonIcon name="block" />
            {copy.block}
          </Button>
        )}
      </div>
      {state.status === 'failed' ? (
        <LoadFailed message={teamHoursCopy.team.loadFailed} retryLabel={teamHoursCopy.team.retry} onRetry={retry} />
      ) : !me || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={3} />
      ) : (
        <SkeletonReveal>
          {desktop ? (
            <>
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
                <WorkingDays me={me} ownerName={ownerName} />
                <TimeOffCard items={me.timeOff} />
              </div>
              <Note icon={lock} className="mt-[18px]">
                {copy.ownTitle}. {copy.own}
              </Note>
            </>
          ) : (
            <>
              <PhoneRows me={me} ownerName={ownerName} />
              <Callout tone="notice" title={copy.ownTitle} className="mt-5">
                {copy.own}
              </Callout>
              {canBlock && (
                <Button fullWidth className="mt-4" onClick={() => navigate(`${PATH}/block`)}>
                  <ButtonIcon name="block" />
                  {copy.block}
                </Button>
              )}
            </>
          )}
        </SkeletonReveal>
      )}
      {form}
      {clash}
    </div>
  );
}

/** "Fri 20 Nov" or "Fri 20 Nov, 10:00 – 12:00" */
const whenOf = ({ date, start, end }: TimeOffDraft) => (start && end ? `${formatDay(date)}, ${timeOffWhen({ start, end })}` : formatDay(date));

const StatusTag = ({ item }: { item: TimeOff }) => <Tag tone={item.status === 'waiting' ? 'grey' : 'yellow'}>{item.status === 'waiting' ? copy.waiting : copy.blocked}</Tag>;

function PhoneRows({ me, ownerName }: { me: PersonHours; ownerName: string }) {
  const row = (title: string, items: TimeOff[]) => {
    const [first, ...more] = items;
    const line = first && [isLeave(first) ? timeOffDay(first) : copy.line(timeOffDay(first), timeOffWhen(first)), more.length > 0 && copy.andMore(more.length)].filter(Boolean).join(' ');
    return <ListRow title={title} description={line ?? copy.none} trailing={first && <StatusTag item={first} />} />;
  };
  return (
    <div className="flex flex-col gap-2.5">
      <ListRow title={copy.working} description={copy.workingLine(summarizeWeekly(me.weekly), ownerName)} className="border-[#34415a] bg-[#fcffe5]" />
      {row(
        copy.timeOff,
        me.timeOff.filter((item) => !isLeave(item)),
      )}
      {row(copy.leave, me.timeOff.filter(isLeave))}
    </div>
  );
}

const CARD = 'font-body flex flex-col gap-3.5 rounded-[20px] border border-[#dce2eb] bg-white p-5';
const CARD_TITLE = 'text-[16px] font-semibold leading-[19px] text-[#070b19]';

function WorkingDays({ me, ownerName }: { me: PersonHours; ownerName: string }) {
  return (
    <section className={CARD}>
      <h2 className={CARD_TITLE}>{copy.working}</h2>
      <ul className="grid grid-cols-7 gap-2">
        {WEEKDAYS.map((day) => {
          const hours = me.weekly[day];
          return (
            <li key={day} className={cn('flex h-[59px] flex-col items-center justify-center gap-1 rounded-[12px]', hours.open && 'bg-[#edf1f6]')}>
              <span className={cn('text-[13px] font-semibold leading-4', hours.open ? 'text-[#070b19]' : 'text-[#4c5b73]')}>{WEEKDAY_SHORT[day]}</span>
              <span className="text-[12px] leading-[15px] text-[#4c5b73]">{hours.open ? compactRange(hours.start, hours.end) : copy.off}</span>
            </li>
          );
        })}
      </ul>
      <p className="flex items-center gap-2 text-[13px] font-medium leading-4 text-[#4c5b73]">
        <img src={lock} alt="" aria-hidden="true" className="h-4 w-4" />
        {copy.setBy(ownerName)}
      </p>
    </section>
  );
}

function TimeOffCard({ items }: { items: TimeOff[] }) {
  return (
    <section className={CARD}>
      <h2 className={CARD_TITLE}>{copy.timeOff}</h2>
      {items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const reason = block.reasons[item.reason];
            return (
              <li key={item.id} className="flex min-h-[58px] items-center gap-2.5 rounded-[14px] border border-[#dce2eb] px-3.5 py-2.5">
                <img src={calendar} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold leading-[17px] text-[#070b19]">{timeOffDay(item)}</span>
                  <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73]">{item.start ? copy.rangeReason(timeOffWhen(item), reason) : copy.allDayReason(reason)}</span>
                </span>
                <StatusTag item={item} />
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[13px] leading-4 text-[#4c5b73]">{items.length > 0 ? copy.nothingElse : copy.nothing}</p>
    </section>
  );
}

interface BlockStepProps {
  me: PersonHours;
  today: string;
  draft: Draft;
  busy: boolean;
  desktop: boolean;
  onChange: (draft: Draft) => void;
  onSubmit: () => void;
  onClose: () => void;
}

// M-34.6
function BlockStep({ me, today, draft, busy, desktop, onChange, onSubmit, onClose }: BlockStepProps) {
  const working = windowOn(me, draft.date);
  const day = formatDay(draft.date);
  const label = 'font-body text-[15px] font-semibold leading-[18px] text-[#070b19]';

  function pickDay(date: string) {
    const start = windowOn(me, date)?.start ?? draft.from;
    onChange({ ...draft, date, from: start, to: start + 60 });
  }

  const fields = (
    <div className="flex flex-col gap-4">
      <WeekStrip
        start={today}
        canGoEarlier={false}
        onShift={() => undefined}
        showNav={false}
        label={block.days}
        onPick={pickDay}
        dayState={(key) => ({ selected: key === draft.date, muted: !windowOn(me, key) })}
        className="lg:[&_[role=group]]:gap-2 lg:[&_button]:h-[66px] lg:[&_button]:flex-1"
      />
      <p className={label}>{day}</p>
      {working ? (
        <>
          <RateChips label={block.length} options={['all', 'part'] as const} value={draft.part ? 'part' : 'all'} format={(value) => (value === 'all' ? block.allDay : block.part)} onChange={(value) => onChange({ ...draft, part: value === 'part' })} />
          {/* TODO(design): the times for part of a day aren't drawn. these are the M-15.5 steppers */}
          {draft.part && (
            <div className="flex flex-col gap-3">
              <StepperRow labelClassName="font-body text-[14px] lg:text-[14px]" label={block.from} value={draft.from} min={working.start} max={working.end - STEP} step={STEP} format={formatMinutesAsClock} valueWidth={76} onChange={(from) => onChange({ ...draft, from, to: Math.max(draft.to, from + STEP) })} />
              <StepperRow labelClassName="font-body text-[14px] lg:text-[14px]" label={block.to} value={draft.to} min={draft.from + STEP} max={working.end} step={STEP} format={formatMinutesAsClock} valueWidth={76} onChange={(to) => onChange({ ...draft, to })} />
            </div>
          )}
          <p className={label}>{block.why}</p>
          <RateChips label={block.why} options={TIME_OFF_REASONS} value={draft.reason as (typeof TIME_OFF_REASONS)[number]} format={(reason) => block.reasons[reason]} onChange={(reason) => onChange({ ...draft, reason })} />
        </>
      ) : (
        <Callout tone="notice" live>
          {block.notWorking(day)}
        </Callout>
      )}
    </div>
  );

  if (desktop) {
    return (
      <HoursDialog title={block.title} description={block.description} onClose={() => !busy && onClose()} className="w-[620px]">
        {fields}
        <div className="mt-4 flex justify-end gap-2.5">
          <Button variant="outline" className="lg:h-[42px]" disabled={busy} onClick={onClose}>
            {block.cancel}
          </Button>
          <Button variant="outline" className={cn(darkButtonClass, 'lg:h-[42px]')} loading={busy} disabled={!working} onClick={onSubmit}>
            <ButtonIcon name="block" />
            {block.submit}
          </Button>
        </div>
      </HoursDialog>
    );
  }
  return (
    <>
      <BackLink label={block.back} onClick={onClose} />
      <AuthHeading title={block.title} description={block.description} />
      {fields}
      <StepActions>
        <Button fullWidth loading={busy} disabled={!working} onClick={onSubmit}>
          <ButtonIcon name={working ? 'block' : 'block-disabled'} />
          {block.submit}
        </Button>
        <TextLink disabled={busy} onClick={onClose}>
          {block.cancel}
        </TextLink>
      </StepActions>
    </>
  );
}

// M-34.6a: staff can't move bookings, so the owner sorts them first
function BookingsStep({ date, bookings, ownerName, busy, desktop, onSend, onBack }: { date: string; bookings: CalendarBooking[]; ownerName: string; busy: boolean; desktop: boolean; onSend: () => void; onBack: () => void }) {
  const text = teamHoursCopy.ownClash;
  const count = bookings.length;
  const title = text.title(count);
  const description = text.description(formatDay(date), count);
  const rows = (
    <ul className="flex flex-col gap-2.5">
      {bookings.map((booking) => (
        <li key={booking.id}>
          <BookingRow booking={booking} line={text.withYou(booking.service)} tag={<Tag>{text.status[booking.status]}</Tag>} className="lg:items-center lg:rounded-[16px] lg:border lg:border-[#dce2eb] lg:px-4 lg:py-3.5" />
        </li>
      ))}
    </ul>
  );

  if (desktop) {
    return (
      <HoursDialog icon={calendar} title={title} description={description} onClose={() => !busy && onBack()} className="w-[540px]">
        {rows}
        <Note icon={arrowRight} title={text.decidesTitle(ownerName, count)} className="mt-4">
          {text.decides(ownerName, count)}
        </Note>
        <div className="mt-4 flex justify-end gap-2.5">
          <Button variant="outline" className="lg:h-[42px]" disabled={busy} onClick={onBack}>
            <ButtonIcon name="calendar" />
            {text.other}
          </Button>
          <Button variant="outline" className={cn(darkButtonClass, 'lg:h-[42px]')} loading={busy} onClick={onSend}>
            <ButtonIcon name="arrow-right" />
            {text.send(ownerName)}
          </Button>
        </div>
      </HoursDialog>
    );
  }
  return (
    <>
      <BackLink label={block.back} onClick={onBack} />
      <AuthHeading title={title} description={description} />
      {rows}
      <Callout tone="notice" title={text.decidesTitle(ownerName, count)} className="mt-4">
        {text.decides(ownerName, count)}
      </Callout>
      <StepActions>
        <Button fullWidth loading={busy} onClick={onSend}>
          <ButtonIcon name="arrow-right" />
          {text.send(ownerName)}
        </Button>
        <TextLink disabled={busy} onClick={onBack}>
          {text.other}
        </TextLink>
      </StepActions>
    </>
  );
}

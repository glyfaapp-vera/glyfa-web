import { useCallback, useEffect, useId, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { waitlistCopy } from '@/data/waitlistCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { waitlistApi, type DayWaitlist } from '@/services/waitlistApi';
import { formatDay } from '../calendar/calendarRules';
import { Icon, InfoNote } from '../customerBooking/BookingParts';
import { Avatar } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { clockOf } from '../visit/visitRules';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import history from '@/assets/icons/solar-history.svg';

const copy = waitlistCopy.owner;
/** "Wed 23" */
const shortDay = (key: string) => formatDay(key).replace(/ \w+$/, '');

/** how many wait on a day, for the calendar's way in */
export function useWaitlistCount(date: string, enabled: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    waitlistApi.countDays(date, date).then(
      (counts) => !cancelled && setCount(counts[date] ?? 0),
      () => !cancelled && setCount(0),
    );
    return () => {
      cancelled = true;
    };
  }, [date, enabled]);
  return enabled ? count : 0;
}

/** the calendar's way to M-21.4, under the days. not drawn in the design */
export function WaitlistBar({ date, count, onOpen }: { date: string; count: number; onOpen: () => void }) {
  if (!count) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="font-body flex w-full items-center gap-3 rounded-[16px] bg-[#faffcc] px-4 py-3 text-left transition-colors hover:bg-[#f5ff99] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none motion-safe:animate-step"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white">
        <Icon src={history} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 text-[14px] font-semibold text-[#070b19]">{copy.open(shortDay(date))}</span>
      <span className="rounded-full bg-[#eeff00] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.waiting(count)}</span>
      <Icon src={chevronRight} className="h-4 w-4" />
    </button>
  );
}

// M-21.4: who waits for a day, in order
export function WaitlistDay({ date, layout, onClose }: { date: string; layout: 'page' | 'drawer'; onClose: () => void }) {
  const toast = useToast();
  const titleId = useId();
  const [day, setDay] = useState<DayWaitlist | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const timing = useSkeletonTiming(!day && !failed);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setDay(await waitlistApi.getDay(date));
    } catch {
      setFailed(true);
    }
  }, [date]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(on: boolean) {
    if (!day) return;
    setSaving(true);
    setDay({ ...day, autoOffer: on });
    try {
      await waitlistApi.setAutoOffer(on);
      toast({ tone: 'success', title: on ? copy.autoOn : copy.autoOff, topic: 'waitlist-auto' });
    } catch (error) {
      setDay({ ...day, autoOffer: !on });
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setSaving(false);
  }

  const offered = day?.people.find((person) => person.offeredAt);
  return (
    <div className={cn('font-body flex flex-col gap-[18px]', layout === 'page' ? 'animate-step pb-32' : 'min-h-full px-7 pt-7 pb-6')}>
      {layout === 'drawer' ? (
        <div className="flex items-center justify-between pb-4">
          <p className="text-[15px] font-semibold text-[#070b19]">{copy.panel}</p>
          <Button variant="outline" aria-label={copy.close} title={copy.close} className="h-9 w-9 rounded-full border border-[#e2e4e9] px-0 lg:h-9" onClick={onClose}>
            <Icon src={arrowRight} className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <BackLink label={copy.back} onClick={onClose} />
      )}
      <div>
        <h1 id={titleId} tabIndex={-1} className="font-head text-[26px] leading-[39px] font-semibold text-[#070b19] outline-none">
          {copy.title(shortDay(date))}
        </h1>
        {day && <p className="mt-1 text-[14px] text-[#666666]">{copy.line(day.full, day.people.length)}</p>}
      </div>
      {failed ? (
        <LoadFailed message={copy.loadFailed} retryLabel={waitlistCopy.retry} onRetry={() => void load()} />
      ) : !day ? (
        timing.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
      ) : (
        <>
          <div className="flex items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#070b19]">{copy.auto}</p>
              <p className="mt-0.5 text-[13px] text-[#666666]">{copy.autoLine}</p>
            </div>
            <Switch checked={day.autoOffer} disabled={saving} onChange={(on) => void toggle(on)} label={copy.auto} size="xl" whiteKnob className="shrink-0" />
          </div>
          {day.people.length === 0 ? (
            <p className="text-[14px] text-[#666666]">{copy.empty}</p>
          ) : (
            <ol className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
              {day.people.map((person, index) => (
                <li key={person.id} className={cn('flex items-center gap-3 px-4 py-[13px] motion-safe:animate-step', index > 0 && 'border-t border-[#e2e4e9]')} style={{ animationDelay: `${index * 60}ms` }}>
                  <Avatar name={person.name} className="h-10 w-10 text-[15px]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-[#070b19]">{person.name}</p>
                    <p className="mt-[3px] text-[13px] text-[#666666]">{copy.personLine(person.service, waitlistCopy.partsText(person.parts), person.memberName)}</p>
                  </div>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]', person.offeredAt ? 'bg-[#eeff00]' : 'bg-[#f4f5f7]')}>
                    {person.offeredAt ? copy.offered(clockOf(person.offeredAt)) : `#${person.position}`}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {day.lastFreed && offered && <InfoNote>{copy.note(day.lastFreed.staffName, clockOf(day.lastFreed.startsAt), day.lastFreed.offeredTo)}</InfoNote>}
        </>
      )}
    </div>
  );
}

/** desktop: the day's waitlist in a panel over the calendar, as M-21.4 desktop draws it */
export function WaitlistDrawer({ date, onClose }: { date: string | null; onClose: () => void }) {
  const [shown, setShown] = useState(date);
  if (date && date !== shown) setShown(date);
  return (
    <dialog
      {...useDialog(Boolean(date), onClose)}
      aria-label={shown ? copy.title(shortDay(shown)) : copy.panel}
      className="my-0 mr-0 ml-auto h-dvh max-h-none w-[460px] max-w-full border-0 bg-white p-0 shadow-[0_0_40px_rgba(5,13,31,0.18)] backdrop:bg-[#0a0d1a]/30 motion-safe:animate-drawer motion-safe:backdrop:animate-backdrop-in"
    >
      {shown && date && <WaitlistDay key={shown} date={shown} layout="drawer" onClose={onClose} />}
    </dialog>
  );
}

// /app/calendar/waitlist/:date on phones
export function WaitlistDayPage() {
  const { business } = useAppData();
  const { date = '' } = useParams();
  const navigate = useNavigate();
  if (business.viewer.role === 'staff') return <Navigate to="/app/calendar" replace />;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return <Navigate to="/app/calendar" replace />;
  return <WaitlistDay date={date} layout="page" onClose={() => navigate('/app/calendar')} />;
}

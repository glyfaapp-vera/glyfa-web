import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { visitCopy as copy } from '@/data/visitCopy';
import { addDays, dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { visitApi, type FreeDay, type OwnerVisit } from '@/services/visitApi';
import { Icon } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { clockOf, suggestNext } from './visitRules';
import chevronLeft from '@/assets/icons/solar-chevron-left.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';

/** how far ahead free times are offered */
export const DAYS_AHEAD = 21;
const PER_PAGE = 5;

/** free starts for the next three weeks, again when the person or length changes */
export function useFreeDays(staffId: string | null, minutes: number, exceptVisitId?: string, from: string = dateKey(new Date())) {
  const [state, setState] = useState<{ status: 'loading' } | { status: 'failed' } | { status: 'ready'; days: FreeDay[] }>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    visitApi
      .freeTimes({ staffId, minutes, from, to: addDays(from, DAYS_AHEAD - 1), exceptVisitId })
      .then((days) => !cancelled && setState({ status: 'ready', days }))
      .catch(() => !cancelled && setState({ status: 'failed' }));
    return () => {
      cancelled = true;
    };
  }, [staffId, minutes, exceptVisitId, from, attempt]);
  return { state, retry: () => setAttempt((n) => n + 1) };
}

/** M-18.1 / M-05.3: their usual gap after this visit, with the same person. null while loading or when nothing fits */
export function useSuggestedNext(visit: OwnerVisit) {
  const today = dateKey(new Date());
  const from = addDays(dateKey(new Date(visit.startsAt)), Math.max(1, (visit.customer.usualGapDays ?? 28) - 7));
  const free = useFreeDays(visit.staffId, visit.minutes, undefined, from < today ? today : from);
  const suggestion = free.state.status === 'ready' ? suggestNext(visit, visit.customer.usualGapDays, free.state.days) : null;
  return { suggestion, ready: free.state.status === 'ready' };
}

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayNumber = (key: string) => Number(key.slice(8));
const dateOf = (key: string) => new Date(`${key}T12:00:00`);

// M-19.3 / M-18.2: five days with free times, then that day's starts
export function FreeTimes({ load, selected, onPick, label, exclude }: { load: ReturnType<typeof useFreeDays>; selected: string | null; onPick: (iso: string) => void; label: string; exclude?: string }) {
  // a move never offers the time the visit already has
  const days = useMemo(
    () => (load.state.status === 'ready' ? load.state.days.map((day) => ({ ...day, times: day.times.filter((iso) => iso !== exclude) })).filter((day) => day.times.length) : []),
    [load.state, exclude],
  );
  const selectedKey = selected ? dateKey(new Date(selected)) : null;
  const [day, setDay] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const shownKey = day ?? selectedKey ?? days[0]?.date ?? null;

  // land on the page with the picked day
  useEffect(() => {
    const index = days.findIndex((item) => item.date === shownKey);
    if (index >= 0) setPage(Math.floor(index / PER_PAGE));
  }, [days, shownKey]);

  if (load.state.status === 'failed') return <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={load.retry} />;
  if (load.state.status !== 'ready') return <ListRowsSkeleton rows={2} withPill={false} />;
  if (!days.length) return <p className="font-body text-[14px] text-[#666666]">{copy.move.none}</p>;

  const pages = Math.ceil(days.length / PER_PAGE);
  const shown = days.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const times = days.find((item) => item.date === shownKey)?.times ?? [];
  const arrow = 'h-8 w-8 rounded-full border border-[#e2e4e9] px-0 lg:h-8 disabled:opacity-40';

  return (
    <div className="font-body flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-[#666666]">{label}</p>
        {pages > 1 && (
          <div className="flex gap-2">
            <Button variant="outline" aria-label={copy.move.previous} title={copy.move.previous} disabled={page === 0} className={arrow} onClick={() => setPage(page - 1)}>
              <Icon src={chevronLeft} className="h-4 w-4" />
            </Button>
            <Button variant="outline" aria-label={copy.move.later} title={copy.move.later} disabled={page >= pages - 1} className={arrow} onClick={() => setPage(page + 1)}>
              <Icon src={chevronRight} className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-2">
        {shown.map((item) => {
          const on = item.date === shownKey;
          return (
            <button
              key={item.date}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setDay(item.date)}
              className={cn(
                'flex h-[66px] flex-col items-center justify-center rounded-[16px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
                on ? 'bg-[#070b19] text-white' : 'border border-[#e2e4e9] bg-white text-[#070b19] hover:border-[#a6abb2]',
              )}
            >
              <span className={cn('text-[12px] font-medium', on ? 'text-white' : 'text-[#666666]')}>{weekday.format(dateOf(item.date))}</span>
              <span className="mt-0.5 text-[17px] font-semibold">{dayNumber(item.date)}</span>
              <span aria-hidden="true" className={cn('mt-0.5 h-1.5 w-1.5 rounded-full', on ? 'bg-[#eeff00]' : 'bg-[#070b19]')} />
            </button>
          );
        })}
      </div>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2.5">
        {times.map((iso) => {
          const on = iso === selected;
          return (
            <button
              key={iso}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(iso)}
              className={cn(
                'h-11 rounded-[14px] text-[14px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
                on ? 'bg-[#070b19] font-semibold text-white' : 'border border-[#e2e4e9] bg-white font-medium text-[#070b19] hover:border-[#a6abb2]',
              )}
            >
              {clockOf(iso)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

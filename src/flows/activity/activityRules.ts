import { activityCopy, nothingMatches } from '@/data/activityCopy';
import { addDays, dateKey, parseDateKey } from '@/lib/availability';
import type { ActivityEntry, ActivityQuery } from '@/services/activityTypes';
import { clock } from '../alerts/alertRules';

const copy = activityCopy;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const dayMonth = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Wed 16 Dec" */
export const shortDay = (key: string) => dayMonth.format(parseDateKey(key)).replace(',', '');

/** Today, Yesterday, then the date */
export function dayLabel(key: string, now = new Date()): string {
  const today = dateKey(now);
  if (key === today) return copy.days.today;
  if (key === addDays(today, -1)) return copy.days.yesterday;
  return shortDay(key);
}

/** "Sat 19 Dec, 9:30am", or "Today, 10:05am" */
export const whenLong = (iso: string, now = new Date()) => {
  const key = dateKey(new Date(iso));
  return `${key === dateKey(now) ? copy.days.today : shortDay(key)}, ${clock(iso)}`;
};

/** who did it, from where the viewer sits */
export function lineOf(entry: ActivityEntry, { viewer, nameless = false }: { viewer: string; nameless?: boolean }): string {
  if (entry.actorName === viewer) return `${copy.you} ${entry.summary}`;
  return nameless ? capital(entry.summary) : `${entry.actorName} ${entry.summary}`;
}

export function subLineOf(entry: ActivityEntry): string {
  if (entry.kind === 'refused') return copy.refusedLine(entry.reason ?? copy.notTheirs);
  if (entry.kind === 'request') return copy.line(copy.waiting, clock(entry.at));
  return copy.line(entry.label ?? copy.tabs[entry.area ?? 'bookings'], clock(entry.at));
}

/** newest day first, as they came */
export function byDay(entries: readonly ActivityEntry[]): [string, ActivityEntry[]][] {
  const days = new Map<string, ActivityEntry[]>();
  for (const entry of entries) {
    const key = dateKey(new Date(entry.at));
    days.set(key, [...(days.get(key) ?? []), entry]);
  }
  return [...days];
}

export const isFiltered = (query: ActivityQuery) => Boolean(query.who || query.refusedOnly || query.period);

/** "in the last 7 days" */
export function periodWords(query: ActivityQuery): string {
  switch (query.period) {
    case null:
      return '';
    case 'today':
      return 'today';
    case 'week':
      return 'in the last 7 days';
    case 'month':
      return 'in the last 30 days';
    case 'dates':
      return query.from && query.to ? `between ${shortDay(query.from)} and ${shortDay(query.to)}` : query.from ? `since ${shortDay(query.from)}` : query.to ? `before ${shortDay(query.to)}` : '';
  }
}

export const emptyLine = (query: ActivityQuery) => nothingMatches(query.who, query.area, query.refusedOnly, periodWords(query));

export function periodChip(query: ActivityQuery): string | null {
  if (!query.period) return null;
  if (query.period !== 'dates') return copy.periods[query.period];
  if (query.from && query.to) return copy.between(shortDay(query.from), shortDay(query.to));
  return copy.periods.dates;
}

const AREA_KEYS = ['bookings', 'team', 'money', 'settings'] as const;
const PERIOD_KEYS = ['today', 'week', 'month', 'dates'] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** the filters live in the address, so Back from a line keeps them */
export function queryFromParams(params: URLSearchParams): ActivityQuery {
  const area = params.get('area');
  const period = params.get('when');
  const day = (key: string) => {
    const value = params.get(key);
    return value && DAY.test(value) ? value : null;
  };
  return {
    area: AREA_KEYS.find((key) => key === area) ?? null,
    who: params.get('who') || null,
    refusedOnly: params.get('refused') === '1',
    period: PERIOD_KEYS.find((key) => key === period) ?? null,
    from: day('from'),
    to: day('to'),
  };
}

export function paramsOf(query: ActivityQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.area) params.set('area', query.area);
  if (query.who) params.set('who', query.who);
  if (query.refusedOnly) params.set('refused', '1');
  if (query.period) params.set('when', query.period);
  if (query.period === 'dates' && query.from) params.set('from', query.from);
  if (query.period === 'dates' && query.to) params.set('to', query.to);
  return params;
}

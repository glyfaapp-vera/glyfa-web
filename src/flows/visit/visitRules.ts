import { dateKey } from '@/lib/availability';
import { formatClockMinutes } from '@/lib/lagosTime';
import type { FreeDay, OwnerVisit } from '@/services/visitTypes';
import { formatDay } from '../calendar/calendarRules';

// owner screens show the device's own time (backend, 2026-12-28), in the design's "10:00 am"
export const clockOf = (iso: string) => {
  const date = new Date(iso);
  return formatClockMinutes(date.getHours() * 60 + date.getMinutes());
};

/** "Tue 17 Nov" */
export const dayOf = (iso: string) => formatDay(dateKey(new Date(iso)));

/** "Tue 17 Nov, 10:00 am" */
export const dayTimeOf = (iso: string) => `${dayOf(iso)}, ${clockOf(iso)}`;

/** "Tue 17, 10:00 am" */
export const shortDayTimeOf = (iso: string) => `${dayOf(iso).replace(/ \w+$/, '')}, ${clockOf(iso)}`;

/** "Today, 9:12 am", "Yesterday, 9:30 am", or the date */
export function whenSaid(iso: string, now: Date = new Date()): string {
  const key = dateKey(new Date(iso));
  const today = dateKey(now);
  const yesterday = dateKey(new Date(now.getTime() - 86_400_000));
  const prefix = key === today ? 'today' : key === yesterday ? 'yesterday' : dayOf(iso);
  return `${prefix}, ${clockOf(iso)}`;
}

/** capitalised for the start of a line */
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export type VisitState =
  | 'cancelled'
  | 'waiting'
  | 'moving'
  | 'no-show'
  /** the job (M-20, M-05): started, finished and waiting for the customer, confirmed, or questioned */
  | 'in-progress'
  | 'confirming'
  | 'confirmed'
  | 'issue'
  | 'done'
  | 'arrived'
  /** M-20.1: from 15 minutes before the start, nothing marked yet */
  | 'due'
  | 'upcoming';

/** a job can start this long before its time */
export const EARLY_START_MINUTES = 15;

export function visitState(visit: OwnerVisit, now: Date = new Date()): VisitState {
  if (visit.status === 'cancelled') return 'cancelled';
  if (visit.status === 'pending') return 'waiting';
  const job = visit.job;
  if (job?.confirmedAt) return 'confirmed';
  if (job?.issue) return 'issue';
  if (job?.finishedAt) return 'confirming';
  if (job) return 'in-progress';
  if (visit.marks?.noShowAt) return 'no-show';
  if (visit.marks?.doneAt) return 'done';
  if (visit.marks?.arrivedAt) return 'arrived';
  if (visit.move) return 'moving';
  return now.getTime() >= Date.parse(visit.startsAt) - EARLY_START_MINUTES * 60_000 ? 'due' : 'upcoming';
}

/** didn't come only makes sense once the visit has started and nobody marked it */
export const canMarkNoShow = (visit: OwnerVisit, now: Date = new Date()) => visitState(visit, now) === 'due' && now.getTime() >= Date.parse(visit.startsAt);

export const minutesSince = (iso: string, now: Date = new Date()) => Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / 60_000));
export const hoursSince = (iso: string, now: Date = new Date()) => Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / 3_600_000));
export const hoursUntil = (iso: string, now: Date = new Date()) => Math.max(0, Math.ceil((Date.parse(iso) - now.getTime()) / 3_600_000));

/** "6 weeks" */
export function gapWeeks(days: number | null): string | null {
  if (!days) return null;
  const weeks = Math.max(1, Math.round(days / 7));
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
}

/** their usual gap after this visit, at the same time of day if it's free; else the nearest free start after that day */
export function suggestNext(visit: Pick<OwnerVisit, 'startsAt'>, gapDays: number | null, days: readonly FreeDay[]): string | null {
  if (!days.length) return null;
  const start = new Date(visit.startsAt);
  const target = new Date(start.getTime() + (gapDays ?? 28) * 86_400_000);
  const targetKey = dateKey(target);
  const clock = start.getHours() * 60 + start.getMinutes();
  const later = days.filter((day) => day.date >= targetKey);
  for (const day of later) {
    const same = day.times.find((iso) => {
      const d = new Date(iso);
      return d.getHours() * 60 + d.getMinutes() === clock;
    });
    if (same) return same;
  }
  return later[0]?.times[0] ?? days[days.length - 1]?.times[0] ?? null;
}

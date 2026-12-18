import { addDays, parseDateKey } from '@/lib/availability';
import type { ListedService } from '@/services/serviceTypes';

export type PauseLength = 'week' | 'fortnight' | 'date';
export const PAUSE_LENGTHS: readonly PauseLength[] = ['week', 'fortnight', 'date'];

/** the day bookings open again. a picked date can't be today or earlier */
export function resumeDay(length: PauseLength, picked: string, today: string): string {
  if (length === 'week') return addDays(today, 7);
  if (length === 'fortnight') return addDays(today, 14);
  const tomorrow = addDays(today, 1);
  return picked > today ? picked : tomorrow;
}

/** "45 min", "1 hr", "2 hrs 30 min" */
export function shortLength(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return `${hours} ${hours === 1 ? 'hr' : 'hrs'}${rest ? ` ${rest} min` : ''}`;
}

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const monthOnly = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });
const fullDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** "10 Jan" */
export const backDay = (key: string) => dayMonth.format(parseDateKey(key));
/** "Sun 10 Jan 2027" */
export const longDay = (key: string) => fullDay.format(parseDateKey(key)).replace(',', '');

const RECENT_DAYS = 31;

/** "19 Dec" for the last month, then "Oct", or "Oct 2025" from another year */
export function retiredWhen(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (now.getTime() - date.getTime() < RECENT_DAYS * 86_400_000) return dayMonth.format(date);
  return (date.getFullYear() === now.getFullYear() ? monthOnly : monthYear).format(date);
}

/** deleting is only for a service nobody ever booked */
export const everBooked = ({ upcoming, past }: Pick<ListedService, 'upcoming' | 'past'>) => (upcoming ?? 0) + (past ?? 0) > 0;

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** "Sunday 10 January" */
export const backOnDay = (key: string) => longDate.format(parseDateKey(key)).replace(',', '');

/** last month's short name, "Nov" */
export function lastMonthName(now: Date = new Date()): string {
  return monthName.format(new Date(now.getFullYear(), now.getMonth() - 1, 1));
}

/** whole percent up or down on last month, 0 when there was nothing to compare */
export const changePercent = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : 0);

/** the top five by visits this month, busiest first */
export function busiest<T extends { monthVisits: number | null }>(services: readonly T[]): T[] {
  return [...services].sort((a, b) => (b.monthVisits ?? 0) - (a.monthVisits ?? 0)).slice(0, 5);
}

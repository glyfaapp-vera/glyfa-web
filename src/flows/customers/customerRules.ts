import { dateKey } from '@/lib/availability';
import { formatDay } from '../calendar/calendarRules';
import { formatHour } from '../calendar/visitRules';

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const monthOnly = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** "Tue 17 Nov" */
export const visitDay = (iso: string) => formatDay(dateKey(new Date(iso)));

/** "15 Dec" */
export const shortDay = (iso: string) => dayMonth.format(new Date(iso));

/** "15 Dec, 11:02am" */
export function stamp(iso: string): string {
  const date = new Date(iso);
  return `${dayMonth.format(date)}, ${formatHour(date.getHours() * 60 + date.getMinutes())}`;
}

/** "Aug", or "Aug 2025" from another year */
export function sinceMonth(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  return (date.getFullYear() === now.getFullYear() ? monthOnly : monthYear).format(date);
}

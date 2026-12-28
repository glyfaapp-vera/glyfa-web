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

// M-06: who counts as a regular, new, or not seen lately
const DAY = 86_400_000;
/** not back in this many weeks counts as "not seen lately" */
export const LAPSED_WEEKS = 8;
const REGULAR_VISITS = 4;
const NEW_DAYS = 30;

export const weeksSince = (iso: string, now: Date = new Date()) => Math.floor((now.getTime() - Date.parse(iso)) / (7 * DAY));

export function isLapsed(customer: { lastVisitAt: string | null }, now: Date = new Date()): boolean {
  return customer.lastVisitAt !== null && weeksSince(customer.lastVisitAt, now) >= LAPSED_WEEKS;
}

export function isRegular(customer: { visitCount: number | null; lastVisitAt: string | null }, now: Date = new Date()): boolean {
  return (customer.visitCount ?? 0) >= REGULAR_VISITS && !isLapsed(customer, now);
}

export function isNewCustomer(customer: { visitCount: number | null; addedAt: string }, now: Date = new Date()): boolean {
  return (customer.visitCount ?? 0) <= 1 && now.getTime() - Date.parse(customer.addedAt) < NEW_DAYS * DAY;
}

/** "yesterday", "last week", "2 weeks ago", "9 weeks ago" */
export function lastSeen(iso: string, now: Date = new Date()): string {
  const days = Math.floor((now.getTime() - Date.parse(iso)) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks === 1) return 'last week';
  return `${weeks} weeks ago`;
}

/** 42 days -> "6 weeks" */
export function gapText(days: number): string {
  const weeks = Math.max(1, Math.round(days / 7));
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
}

/** "Mar 2025", for "since Mar 2025" */
export const sinceMonthYear = (iso: string) => monthYear.format(new Date(iso));

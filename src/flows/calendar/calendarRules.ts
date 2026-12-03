// display rules for the calendar and hours screens, kept out of components so they're testable

import { calendarCopy } from '@/data/calendarCopy';
import { daysInclusive, parseDateKey, toMinutes } from '@/lib/availability';
import type { Break, DayOff, WeeklyHours, WorkDay } from '@/services/availabilityTypes';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import { formatClock, WEEKDAY_SHORT } from '../profile/profileRules';

const summary = calendarCopy.summary;

export { WEEKDAY_LONG, WEEKDAY_SHORT, formatClock } from '../profile/profileRules';

/** "9:00 – 18:00" */
export function formatRange(start: string, end: string): string {
  return `${formatClock(start)} – ${formatClock(end)}`;
}

export function formatWorkDay(day: WorkDay): string {
  return day.open ? formatRange(day.start, day.end) : calendarCopy.weekly.closed;
}

export type WorkDayProblem = 'ends-before-start';

export function validateWorkDay(day: WorkDay): WorkDayProblem | null {
  if (!day.open) return null;
  return toMinutes(day.end) <= toMinutes(day.start) ? 'ends-before-start' : null;
}

export type BreakProblem = 'ends-before-start' | 'outside-hours' | 'no-days';

/** a break needs a day, must end after it starts, and must sit inside each day's hours */
export function validateBreak(item: Omit<Break, 'id'>, weekly: WeeklyHours): BreakProblem | null {
  if (item.days.length === 0) return 'no-days';
  if (toMinutes(item.end) <= toMinutes(item.start)) return 'ends-before-start';
  const outside = item.days.some((day) => {
    const hours = weekly[day];
    return hours.open && (item.start < hours.start || item.end > hours.end);
  });
  return outside ? 'outside-hours' : null;
}

/** group consecutive weekdays: [mon, tue, wed, fri] -> [[mon, tue, wed], [fri]] */
function runs(days: readonly Weekday[]): Weekday[][] {
  const result: Weekday[][] = [];
  for (const day of WEEKDAYS.filter((item) => days.includes(item))) {
    const last = result[result.length - 1];
    const previous = last?.[last.length - 1];
    if (last && previous && WEEKDAYS.indexOf(day) === WEEKDAYS.indexOf(previous) + 1) last.push(day);
    else result.push([day]);
  }
  return result;
}

/** [mon..fri] -> "Mon–Fri", [tue, thu] -> "Tue, Thu" */
export function formatDays(days: readonly Weekday[]): string {
  return runs(days)
    .map((run) => {
      const first = run[0]!;
      const last = run[run.length - 1]!;
      if (run.length === 1) return WEEKDAY_SHORT[first];
      if (run.length === 2) return `${WEEKDAY_SHORT[first]}, ${WEEKDAY_SHORT[last]}`;
      return `${WEEKDAY_SHORT[first]}–${WEEKDAY_SHORT[last]}`;
    })
    .join(', ');
}

/** "Mon–Fri 9:00–18:00 · Sat 10:00–16:00" */
export function summarizeWeekly(weekly: WeeklyHours): string {
  // days that share the same hours, in week order
  const groups = new Map<string, Weekday[]>();
  for (const day of WEEKDAYS) {
    const hours = weekly[day];
    if (!hours.open) continue;
    const key = `${hours.start}-${hours.end}`;
    groups.set(key, [...(groups.get(key) ?? []), day]);
  }
  if (groups.size === 0) return summary.closedAllWeek;
  return [...groups.entries()]
    .map(([key, days]) => {
      const [start = '', end = ''] = key.split('-');
      return `${formatDays(days)} ${formatClock(start)}–${formatClock(end)}`;
    })
    .join(' · ');
}

/** "on working days", or "on Tue, Thu" when the break isn't on every working day */
export function breakDays(item: Pick<Break, 'days'>, weekly: WeeklyHours): string {
  const working = WEEKDAYS.filter((day) => weekly[day].open);
  const everyWorkingDay = working.length > 0 && working.every((day) => item.days.includes(day));
  return everyWorkingDay ? summary.onWorkingDays : `on ${formatDays(item.days)}`;
}

/**
 * "Lunch 13:00–13:30 on working days". `short` leaves "on working days" off, for the
 * Calendar's "This week" panel (design)
 */
export function summarizeBreaks(breaks: readonly Break[], weekly: WeeklyHours, short = false): string {
  if (breaks.length === 0) return summary.noBreaks;
  return [...breaks]
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((item) => {
      const when = breakDays(item, weekly);
      const range = `${item.label} ${formatClock(item.start)}–${formatClock(item.end)}`;
      return short && when === summary.onWorkingDays ? range : `${range} ${when}`;
    })
    .join(' · ');
}

const dayMonth = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const dayOnly = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' });
const monthShort = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const dayNumber = new Intl.DateTimeFormat('en-GB', { day: 'numeric' });

/** "Tue 17 Nov" */
export function formatDay(key: string): string {
  return dayMonth.format(parseDateKey(key)).replace(',', '');
}

/** "Fri 20 to Sun 22 Nov", "Mon 30 Nov to Wed 2 Dec", "Fri 20 Nov" */
export function formatDaySpan(from: string, to: string, joiner = 'to'): string {
  if (from === to) return formatDay(from);
  const start = parseDateKey(from);
  const end = parseDateKey(to);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  const first = sameMonth ? dayOnly.format(start).replace(',', '') : formatDay(from);
  return `${first} ${joiner} ${formatDay(to)}`;
}

/** "Fri 20 to Sun 22 Nov · 3 days" */
export function formatDaysOffRange(from: string, to: string): string {
  return calendarCopy.daysOff.range(formatDaySpan(from, to), daysInclusive(from, to));
}

/** strip heading: "17 – 23 Nov" or "30 Nov – 6 Dec" */
export function formatWeekLabel(start: string, end: string): string {
  const a = parseDateKey(start);
  const b = parseDateKey(end);
  const sameMonth = a.getMonth() === b.getMonth();
  const left = sameMonth ? dayNumber.format(a) : `${dayNumber.format(a)} ${monthShort.format(a)}`;
  return `${left} – ${dayNumber.format(b)} ${monthShort.format(b)}`;
}

/** upcoming days off: "Fri 20 – Sun 22 Nov · Leave and 1 more", or "None coming up" */
export function summarizeDaysOff(daysOff: readonly DayOff[], today: string): string {
  const upcoming = daysOff.filter((item) => item.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  const first = upcoming[0];
  if (!first) return summary.noDaysOff;
  const text = `${formatDaySpan(first.from, first.to, '–')} · ${calendarCopy.daysOff.reasons[first.reason]}`;
  return upcoming.length > 1 ? `${text} ${summary.andMore(upcoming.length - 1)}` : text;
}

/** "10am", "2:30pm", like the booking cards in the design */
export function formatShortTime(iso: string): string {
  const date = new Date(iso);
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours < 12 ? 'am' : 'pm';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return minutes ? `${hour12}:${String(minutes).padStart(2, '0')}${suffix}` : `${hour12}${suffix}`;
}

/**
 * customer times split for the preview. like the design, the midday break divides morning from
 * afternoon (12:00 and 12:30 sit under Morning before a 13:00 lunch); noon when there's no break
 */
export function groupTimes(times: readonly string[], breakStarts: readonly string[] = []) {
  const split = breakStarts.find((start) => start >= '11:00' && start <= '15:00') ?? '12:00';
  return {
    morning: times.filter((time) => time < split),
    afternoon: times.filter((time) => time >= split),
  };
}

/** a weekday's hours with the stepper moved; stays within the day */
export function clampMinutes(value: number): number {
  return Math.min(Math.max(value, 0), 23 * 60 + 30);
}

// how a public profile's numbers are worded (M-17)

import { publicProfileCopy as copy } from '@/data/shareCopy';
import { addDays, dateKey, toMinutes } from '@/lib/availability';
import { WEEKDAYS, type OpeningHours } from '@/services/businessTypes';
import type { PublicProfile } from '@/services/publicProfileTypes';
import { formatDay, formatShortTime } from '../calendar/calendarRules';
import { formatHour } from '../calendar/visitRules';
import { summariseHours, WEEKDAY_SHORT } from '../profile/profileRules';

/** 124 -> "120+". small numbers stay exact */
export const jobsLabel = (count: number) => (count < 100 ? String(count) : `${Math.floor(count / 10) * 10}+`);

/** the cheapest service, null without any */
export const lowestPrice = (services: PublicProfile['services']) => (services.length ? Math.min(...services.map((service) => service.price)) : null);

/** "9am – 6pm" */
export const todayLine = (today: PublicProfile['today']) => (today ? `${formatHour(toMinutes(today.opens))} – ${formatHour(toMinutes(today.closes))}` : copy.closed);

/** "Today, 3pm", "Tomorrow, 10am", "Sat 21 Nov, 10am" */
export function nextFreeLine(iso: string | null, now: Date = new Date()): string {
  if (!iso) return copy.noTimes;
  const key = dateKey(new Date(iso));
  const time = formatShortTime(iso);
  if (key === dateKey(now)) return copy.when.today(time);
  return key === addDays(dateKey(now), 1) ? copy.when.tomorrow(time) : copy.when.day(formatDay(key), time);
}

export function depositLine(services: PublicProfile['services']): string {
  const required = services.filter((service) => service.depositMode === 'required').length;
  if (required > 0) return required === services.length ? copy.deposits.all : copy.deposits.some;
  return services.some((service) => service.depositMode === 'optional') ? copy.deposits.optional : copy.deposits.none;
}

/** "Mon–Sat, 9am to 6pm" when every open day is the same and in a row, otherwise the open and closed days */
export function hoursLine(hours: OpeningHours): string {
  const open = WEEKDAYS.filter((day) => hours[day].open);
  const first = open[0];
  const last = open[open.length - 1];
  if (!first || !last) return summariseHours(hours);
  const inARow = WEEKDAYS.indexOf(last) - WEEKDAYS.indexOf(first) + 1 === open.length;
  const same = open.every((day) => hours[day].opens === hours[first].opens && hours[day].closes === hours[first].closes);
  if (!inARow || !same) return summariseHours(hours);
  const days = first === last ? WEEKDAY_SHORT[first] : `${WEEKDAY_SHORT[first]}–${WEEKDAY_SHORT[last]}`;
  return `${days}, ${formatHour(toMinutes(hours[first].opens))} to ${formatHour(toMinutes(hours[first].closes))}`;
}

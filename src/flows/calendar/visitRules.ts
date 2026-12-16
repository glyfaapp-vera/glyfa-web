// M-14 calendar: grid maths and the short time formats the design uses

import { bookingSpan, dayOffOn, weekdayOfKey, workingWindow } from '@/lib/availability';
import type { Availability, CalendarBooking } from '@/services/availabilityTypes';
import type { OpeningHours } from '@/services/businessTypes';

export interface GridScale {
  /** px per hour */
  hour: number;
  /** what a visit leaves free of its slot, so back-to-back visits don't touch */
  trim: number;
}

/** the day grid on phones and on desktop (M-14.1) */
export const PHONE_SCALE: GridScale = { hour: 38, trim: 3 };
export const DESKTOP_SCALE: GridScale = { hour: 64, trim: 4 };

/** "9am", "12pm", "10:30am" from minutes after midnight */
export function formatHour(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const suffix = hours < 12 || hours === 24 ? 'am' : 'pm';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return rest ? `${hour12}:${String(rest).padStart(2, '0')}${suffix}` : `${hour12}${suffix}`;
}

/** "10am – 12pm", "9 – 10:30am" (one suffix when both sides share it) */
export function formatHourRange(start: number, end: number, joiner = '–'): string {
  const from = formatHour(start);
  const to = formatHour(end);
  const suffix = to.slice(-2);
  const sameHalf = from.slice(-2) === suffix;
  return `${sameHalf && joiner === '–' ? from.slice(0, -2) : from} ${joiner} ${to}`;
}

export interface GridRange {
  /** first hour line, minutes */
  start: number;
  /** last hour line, minutes */
  end: number;
}

/** whole hours covering everyone's working time and every booking that day. null when there's nothing to draw */
export function gridRange(windows: readonly { start: number; end: number }[], spans: readonly { start: number; end: number }[]): GridRange | null {
  const all = [...windows, ...spans];
  if (all.length === 0) return null;
  const start = Math.floor(Math.min(...all.map((item) => item.start)) / 60) * 60;
  const end = Math.ceil(Math.max(...all.map((item) => item.end)) / 60) * 60;
  return { start, end: Math.max(end, start + 60) };
}

/** y of a time inside the grid, from the first hour line */
export const minutesToY = (minutes: number, range: GridRange, scale: GridScale) => ((minutes - range.start) / 60) * scale.hour;

/** a visit sits 2px under its start line and stops just short of its end line, like the design */
export function blockBox(start: number, end: number, range: GridRange, scale: GridScale, minHeight = 0) {
  const top = minutesToY(start, range, scale) + 2;
  const height = Math.max(((end - start) / 60) * scale.hour - scale.trim, minHeight);
  return { top, height };
}

/** Cal/Visit: compact under ~40px, the time line only when there's room for three lines */
export function visitSize(height: number): { compact: boolean; showTime: boolean } {
  return { compact: height < 40, showTime: height >= 60 };
}

/** the business's own closed days, from its opening hours. falls back to nobody working */
export function businessClosed(hours: OpeningHours | null, key: string, anyoneWorking: boolean): boolean {
  if (hours) return !hours[weekdayOfKey(key)].open;
  return !anyoneWorking;
}

export type WeekCell =
  | { kind: 'visits'; count: number; times: string[]; more: number; waiting: boolean }
  | { kind: 'free' }
  | { kind: 'off' };

/** Cal/Week cell: one person's day in the owner week grid (M-14.3) */
export function weekCell(availability: Availability | undefined, bookings: readonly CalendarBooking[], key: string, formatTime: (iso: string) => string): WeekCell {
  const own = bookings.filter((booking) => bookingSpan(booking).key === key).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (own.length > 0) {
    return {
      kind: 'visits',
      count: own.length,
      times: own.slice(0, 2).map((booking) => formatTime(booking.startsAt)),
      more: Math.max(own.length - 2, 0),
      waiting: own.some((booking) => booking.status === 'pending'),
    };
  }
  if (!availability || !workingWindow(availability, key)) return { kind: 'off' };
  return { kind: 'free' };
}

export type ListDay =
  | { kind: 'visits'; visits: CalendarBooking[] }
  | { kind: 'empty' }
  | { kind: 'off' }
  | { kind: 'closed' };

/** the next visit that hasn't started yet, from a day's visits */
export function nextVisit(bookings: readonly CalendarBooking[], now: Date): CalendarBooking | null {
  return [...bookings].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).find((booking) => new Date(booking.startsAt) >= now) ?? null;
}

/** one row of the one-column week list (M-14.7) */
export function listDay(availability: Availability | undefined, bookings: readonly CalendarBooking[], key: string, closed: boolean): ListDay {
  const visits = bookings.filter((booking) => bookingSpan(booking).key === key).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (visits.length > 0) return { kind: 'visits', visits };
  if (closed) return { kind: 'closed' };
  if (!availability || dayOffOn(availability.daysOff, key) || !workingWindow(availability, key)) return { kind: 'off' };
  return { kind: 'empty' };
}

/** "Ngozi", "Ngozi and Chioma", "Ngozi, Chioma and Blessing" */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export const initialOf = (name: string) => name.trim().charAt(0).toUpperCase();

/** wa.me wants the number without the plus */
export const whatsAppLink = (e164: string) => `https://wa.me/${e164.replace(/^\+/, '')}`;

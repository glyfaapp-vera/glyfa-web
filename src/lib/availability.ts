// pure working-time maths for M-16, shared by the calendar screens and the mock backend.
// times are "HH:MM", dates are "YYYY-MM-DD", both in local (business) time

import type { Availability, AvailabilityChange, CalendarBooking, DayOff } from '@/services/availabilityTypes';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';

const pad = (value: number) => String(value).padStart(2, '0');

/** "09:30" -> 570 */
export function toMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** 570 -> "09:30" */
export function fromMinutes(total: number): string {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** local date -> "2026-12-03" */
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "2026-12-03" -> local midnight */
export function parseDateKey(key: string): Date {
  const [year = 1970, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(key: string, days: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** whole days from one date to the other, counting both */
export function daysInclusive(from: string, to: string): number {
  return Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / 86_400_000) + 1;
}

export function weekdayOfKey(key: string): Weekday {
  return WEEKDAYS[(parseDateKey(key).getDay() + 6) % 7] ?? 'mon';
}

/** the 7 dates starting at `start` */
export function weekFrom(start: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function dayOffOn(daysOff: readonly DayOff[], key: string): DayOff | undefined {
  // "YYYY-MM-DD" compares correctly as text
  return daysOff.find((dayOff) => dayOff.from <= key && key <= dayOff.to);
}

/** working time on a date in minutes, null when closed or off */
export function workingWindow(availability: Availability, key: string): { start: number; end: number } | null {
  if (dayOffOn(availability.daysOff, key)) return null;
  const day = availability.weekly[weekdayOfKey(key)];
  if (!day.open) return null;
  return { start: toMinutes(day.start), end: toMinutes(day.end) };
}

export function breaksOn(availability: Availability, key: string) {
  const weekday = weekdayOfKey(key);
  return availability.breaks
    .filter((item) => item.days.includes(weekday))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** a booking's date and minutes in local time */
export function bookingSpan(booking: Pick<CalendarBooking, 'startsAt' | 'endsAt'>) {
  const start = new Date(booking.startsAt);
  const end = new Date(booking.endsAt);
  const startMinutes = start.getHours() * 60 + start.getMinutes();
  return { key: dateKey(start), start: startMinutes, end: startMinutes + Math.round((end.getTime() - start.getTime()) / 60_000) };
}

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && a.end > b.start;

/** inside working hours and clear of every break */
export function bookingFits(availability: Availability, booking: Pick<CalendarBooking, 'startsAt' | 'endsAt'>): boolean {
  const span = bookingSpan(booking);
  const window = workingWindow(availability, span.key);
  if (!window || span.start < window.start || span.end > window.end) return false;
  return !breaksOn(availability, span.key).some((item) => overlaps(span, { start: toMinutes(item.start), end: toMinutes(item.end) }));
}

/** the availability after a change. new days off get `newId` */
export function applyChange(availability: Availability, change: AvailabilityChange, newId: () => string): Availability {
  switch (change.kind) {
    case 'weekly':
      return { ...availability, weekly: change.weekly, breaks: change.breaks };
    case 'breaks':
      return { ...availability, breaks: change.breaks };
    case 'days-off':
      return {
        ...availability,
        daysOff: [...availability.daysOff, { id: newId(), from: change.from, to: change.to, reason: change.reason }].sort((a, b) =>
          a.from.localeCompare(b.from),
        ),
      };
  }
}

/**
 * upcoming bookings for this person that fit their time now but wouldn't after the change.
 * a booking already kept outside hours isn't asked about again
 */
export function findClashes(
  before: Availability,
  after: Availability,
  bookings: readonly CalendarBooking[],
  now: Date = new Date(),
): CalendarBooking[] {
  return bookings
    .filter(
      (booking) =>
        booking.staffId === before.memberId &&
        booking.status !== 'cancelled' &&
        new Date(booking.startsAt) >= now &&
        bookingFits(before, booking) &&
        !bookingFits(after, booking),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * start times a customer could book on a date: inside working hours, clear of breaks and other
 * bookings, and not already past. every `step` minutes, for something `length` minutes long
 */
export function openTimes(
  availability: Availability,
  bookings: readonly CalendarBooking[],
  key: string,
  now: Date = new Date(),
  step = 30,
  length = 30,
): string[] {
  const window = workingWindow(availability, key);
  if (!window) return [];
  const blocked = [
    ...breaksOn(availability, key).map((item) => ({ start: toMinutes(item.start), end: toMinutes(item.end) })),
    ...bookings
      .filter((booking) => booking.staffId === availability.memberId && booking.status !== 'cancelled')
      .map(bookingSpan)
      .filter((span) => span.key === key),
  ];
  const today = dateKey(now);
  if (key < today) return [];
  const earliest = key === today ? now.getHours() * 60 + now.getMinutes() : -1;

  const times: string[] = [];
  for (let start = window.start; start + length <= window.end; start += step) {
    const slot = { start, end: start + length };
    if (start <= earliest || blocked.some((item) => overlaps(slot, item))) continue;
    times.push(fromMinutes(start));
  }
  return times;
}

import { describe, expect, it } from 'vitest';
import type { Availability, CalendarBooking, WeeklyHours } from '@/services/availabilityTypes';
import { WEEKDAYS } from '@/services/businessTypes';
import { blockBox, businessClosed, DESKTOP_SCALE, formatHour, formatHourRange, gridRange, joinNames, listDay, nextVisit, PHONE_SCALE, visitSize, weekCell, whatsAppLink } from './visitRules';

const weekly = Object.fromEntries(WEEKDAYS.map((day) => [day, { open: day !== 'sun', start: '09:00', end: '17:00' }])) as WeeklyHours;
const person: Availability = { memberId: 'm2', weekly, breaks: [], daysOff: [{ id: 'd', from: '2026-11-20', to: '2026-11-20', reason: 'leave' }] };

// 2026-11-17 is a Tuesday
function visit(id: string, day: number, hour: number, status: CalendarBooking['status'] = 'confirmed'): CalendarBooking {
  const start = new Date(2026, 10, day, hour, 0);
  const end = new Date(2026, 10, day, hour + 1, 0);
  return { id, startsAt: start.toISOString(), endsAt: end.toISOString(), service: 'Braids', customerFirstName: 'Ada', status, staffId: 'm2', staffName: 'Chioma' };
}
const short = (iso: string) => formatHour(new Date(iso).getHours() * 60);

describe('time formats', () => {
  it('writes hours the way the design does', () => {
    expect(formatHour(9 * 60)).toBe('9am');
    expect(formatHour(12 * 60)).toBe('12pm');
    expect(formatHour(10 * 60 + 30)).toBe('10:30am');
    expect(formatHourRange(10 * 60, 12 * 60)).toBe('10am – 12pm');
    expect(formatHourRange(9 * 60, 10 * 60 + 30)).toBe('9 – 10:30am');
    expect(formatHourRange(9 * 60, 17 * 60, 'to')).toBe('9am to 5pm');
  });

  it('joins names', () => {
    expect(joinNames(['Ngozi'])).toBe('Ngozi');
    expect(joinNames(['Ngozi', 'Chioma', 'Blessing'])).toBe('Ngozi, Chioma and Blessing');
  });

  it('builds a wa.me link', () => {
    expect(whatsAppLink('+2348035550142')).toBe('https://wa.me/2348035550142');
  });
});

describe('day grid', () => {
  it('covers working time and bookings in whole hours', () => {
    expect(gridRange([{ start: 540, end: 1020 }], [{ start: 1020, end: 1110 }])).toEqual({ start: 540, end: 1140 });
    expect(gridRange([], [])).toBeNull();
  });

  it('places visits like Cal/Visit', () => {
    const range = { start: 540, end: 1020 };
    // Ada 10am–12pm sits 2px under the 10am line, 73px tall
    expect(blockBox(600, 720, range, PHONE_SCALE)).toEqual({ top: 40, height: 73 });
    // desktop: 64px an hour, 124px tall
    expect(blockBox(600, 720, range, DESKTOP_SCALE)).toEqual({ top: 66, height: 124 });
    expect(blockBox(540, 630, range, DESKTOP_SCALE)).toEqual({ top: 2, height: 92 });
    expect(visitSize(54)).toEqual({ compact: false, showTime: false });
    expect(visitSize(73)).toEqual({ compact: false, showTime: true });
    expect(visitSize(30).compact).toBe(true);
  });
});

describe('next visit', () => {
  it('skips visits that already started', () => {
    const day = [visit('b', 17, 14), visit('a', 17, 10)];
    expect(nextVisit(day, new Date(2026, 10, 17, 8))?.id).toBe('a');
    expect(nextVisit(day, new Date(2026, 10, 17, 11))?.id).toBe('b');
    expect(nextVisit(day, new Date(2026, 10, 17, 15))).toBeNull();
  });
});

describe('week cells', () => {
  const bookings = [visit('a', 17, 9, 'pending'), visit('b', 17, 13), visit('c', 17, 15)];

  it('counts visits, shows two times and a waiting dot', () => {
    expect(weekCell(person, bookings, '2026-11-17', short)).toEqual({ kind: 'visits', count: 3, times: ['9am', '1pm'], more: 1, waiting: true });
  });

  it('is free on a working day, off on a day off or closed day', () => {
    expect(weekCell(person, bookings, '2026-11-18', short)).toEqual({ kind: 'free' });
    expect(weekCell(person, bookings, '2026-11-20', short)).toEqual({ kind: 'off' });
    expect(weekCell(person, bookings, '2026-11-22', short)).toEqual({ kind: 'off' });
  });

  it('sorts the one-column list', () => {
    expect(listDay(person, bookings, '2026-11-17', false)).toMatchObject({ kind: 'visits' });
    expect(listDay(person, bookings, '2026-11-18', false)).toEqual({ kind: 'empty' });
    expect(listDay(person, bookings, '2026-11-20', false)).toEqual({ kind: 'off' });
    expect(listDay(person, bookings, '2026-11-22', true)).toEqual({ kind: 'closed' });
  });

  it('reads closed days from the opening hours', () => {
    const hours = Object.fromEntries(WEEKDAYS.map((day) => [day, { open: day !== 'sun', opens: '09:00', closes: '17:00' }])) as never;
    expect(businessClosed(hours, '2026-11-22', true)).toBe(true);
    expect(businessClosed(null, '2026-11-22', false)).toBe(true);
    expect(businessClosed(null, '2026-11-22', true)).toBe(false);
  });
});

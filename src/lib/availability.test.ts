import { describe, expect, it } from 'vitest';
import type { Availability, CalendarBooking, WeeklyHours } from '@/services/availabilityTypes';
import { WEEKDAYS } from '@/services/businessTypes';
import { addDays, applyChange, bookingFits, daysInclusive, findClashes, fromMinutes, openTimes, toMinutes, weekdayOfKey } from './availability';

const weekdays = WEEKDAYS.slice(0, 5);
const weekly = Object.fromEntries(
  WEEKDAYS.map((day) => [day, { open: weekdays.includes(day), start: '09:00', end: '18:00' }]),
) as WeeklyHours;

const ngozi: Availability = {
  memberId: 'm1',
  weekly,
  breaks: [{ id: 'k1', label: 'Lunch', start: '13:00', end: '13:30', days: [...weekdays] }],
  daysOff: [],
};

// Fri 20 Nov 2026 and Sat 21 Nov 2026, local time
const FRIDAY = '2026-11-20';

function at(key: string, time: string, minutes: number, extra: Partial<CalendarBooking> = {}): CalendarBooking {
  const [year, month, day] = key.split('-').map(Number);
  const start = new Date(year!, month! - 1, day!, toMinutes(time) / 60, toMinutes(time) % 60);
  return {
    id: `${key}-${time}`,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + minutes * 60_000).toISOString(),
    service: 'Braids',
    customerFirstName: 'Ada',
    status: 'confirmed',
    staffId: 'm1',
    staffName: 'Ngozi',
    ...extra,
  };
}

const longAgo = new Date(2026, 0, 1);

describe('working-time maths', () => {
  it('converts times and dates', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(fromMinutes(570)).toBe('09:30');
    expect(weekdayOfKey(FRIDAY)).toBe('fri');
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02');
    expect(daysInclusive('2026-11-20', '2026-11-22')).toBe(3);
  });

  it('only fits bookings inside hours and clear of breaks', () => {
    expect(bookingFits(ngozi, at(FRIDAY, '10:00', 180))).toBe(true);
    expect(bookingFits(ngozi, at(FRIDAY, '12:30', 60))).toBe(false); // runs into lunch
    expect(bookingFits(ngozi, at(FRIDAY, '17:00', 120))).toBe(false); // past 18:00
    expect(bookingFits(ngozi, at('2026-11-22', '10:00', 60))).toBe(false); // Sunday, closed
  });
});

describe('clashes (shown before anything is saved)', () => {
  it('finds bookings inside new days off, like the design (2 bookings)', () => {
    const after = applyChange(ngozi, { kind: 'days-off', from: FRIDAY, to: '2026-11-22', reason: 'leave' }, () => 'd1');
    const bookings = [at(FRIDAY, '10:00', 180), at('2026-11-23', '10:00', 60)];
    expect(findClashes(ngozi, after, bookings, longAgo).map((item) => item.id)).toEqual([`${FRIDAY}-10:00`]);
  });

  it('finds bookings a shorter day leaves outside', () => {
    const after = applyChange(ngozi, { kind: 'weekly', weekly: { ...weekly, fri: { open: true, start: '09:00', end: '12:00' } }, breaks: ngozi.breaks }, () => '');
    expect(findClashes(ngozi, after, [at(FRIDAY, '14:00', 60)], longAgo)).toHaveLength(1);
  });

  it('ignores past, cancelled and other people’s bookings, and ones already outside hours', () => {
    const after = applyChange(ngozi, { kind: 'days-off', from: FRIDAY, to: FRIDAY, reason: 'sick' }, () => 'd1');
    const bookings = [
      at(FRIDAY, '10:00', 60, { status: 'cancelled' }),
      at(FRIDAY, '11:00', 60, { staffId: 'm2' }),
      at(FRIDAY, '17:30', 90), // already ran past closing, kept earlier
    ];
    expect(findClashes(ngozi, after, bookings, longAgo)).toEqual([]);
    expect(findClashes(ngozi, after, [at(FRIDAY, '10:00', 60)], new Date(2026, 11, 1))).toEqual([]);
  });
});

describe('what customers are offered', () => {
  it('never offers breaks, booked times or anything outside hours', () => {
    const times = openTimes(ngozi, [at(FRIDAY, '10:00', 60)], FRIDAY, longAgo);
    expect(times[0]).toBe('09:00');
    expect(times).not.toContain('10:00');
    expect(times).not.toContain('10:30');
    expect(times).not.toContain('13:00');
    expect(times[times.length - 1]).toBe('17:30');
  });

  it('offers nothing on a day off, a closed day, or a past day', () => {
    const off = applyChange(ngozi, { kind: 'days-off', from: FRIDAY, to: FRIDAY, reason: 'leave' }, () => 'd1');
    expect(openTimes(off, [], FRIDAY, longAgo)).toEqual([]);
    expect(openTimes(ngozi, [], '2026-11-22', longAgo)).toEqual([]);
    expect(openTimes(ngozi, [], FRIDAY, new Date(2026, 11, 1))).toEqual([]);
  });

  it('skips times already past today', () => {
    const times = openTimes(ngozi, [], FRIDAY, new Date(2026, 10, 20, 15, 10));
    expect(times[0]).toBe('15:30');
  });
});

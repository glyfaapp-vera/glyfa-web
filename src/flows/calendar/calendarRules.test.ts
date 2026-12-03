import { describe, expect, it } from 'vitest';
import type { WeeklyHours } from '@/services/availabilityTypes';
import { WEEKDAYS } from '@/services/businessTypes';
import {
  formatDaySpan,
  formatDaysOffRange,
  formatShortTime,
  formatWeekLabel,
  groupTimes,
  summarizeBreaks,
  summarizeDaysOff,
  summarizeWeekly,
  validateBreak,
  validateWorkDay,
} from './calendarRules';

const weekly = Object.fromEntries(
  WEEKDAYS.map((day) => [day, { open: day !== 'sun', start: day === 'sat' ? '10:00' : '09:00', end: day === 'sat' ? '16:00' : '18:00' }]),
) as WeeklyHours;

describe('hours summaries', () => {
  it('reads like the design', () => {
    expect(summarizeWeekly(weekly)).toBe('Mon–Fri 9:00–18:00 · Sat 10:00–16:00');
    expect(summarizeBreaks([{ id: 'k', label: 'Lunch', start: '13:00', end: '13:30', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] }], weekly)).toBe(
      'Lunch 13:00–13:30 on working days',
    );
    expect(summarizeBreaks([{ id: 'k', label: 'Prayer', start: '15:00', end: '15:15', days: ['tue', 'thu'] }], weekly)).toBe('Prayer 15:00–15:15 on Tue, Thu');
  });

  it('handles nothing set', () => {
    const closed = Object.fromEntries(WEEKDAYS.map((day) => [day, { open: false, start: '09:00', end: '18:00' }])) as WeeklyHours;
    expect(summarizeWeekly(closed)).toBe('Closed all week');
    expect(summarizeBreaks([], weekly)).toBe('No breaks');
    expect(summarizeDaysOff([], '2026-11-17')).toBe('None coming up');
  });

  it('lists the next days off and ignores past ones', () => {
    const daysOff = [
      { id: 'a', from: '2026-11-01', to: '2026-11-02', reason: 'sick' as const },
      { id: 'b', from: '2026-11-20', to: '2026-11-22', reason: 'leave' as const },
      { id: 'c', from: '2026-11-29', to: '2026-11-29', reason: 'training' as const },
    ];
    expect(summarizeDaysOff(daysOff, '2026-11-17')).toBe('Fri 20 – Sun 22 Nov · Leave and 1 more');
  });
});

describe('dates and times', () => {
  it('formats day ranges like the design', () => {
    expect(formatDaysOffRange('2026-11-20', '2026-11-22')).toBe('Fri 20 to Sun 22 Nov · 3 days');
    expect(formatDaySpan('2026-11-30', '2026-12-02')).toBe('Mon 30 Nov to Wed 2 Dec');
    expect(formatDaysOffRange('2026-11-20', '2026-11-20')).toBe('Fri 20 Nov · 1 day');
    expect(formatWeekLabel('2026-11-17', '2026-11-23')).toBe('17 – 23 Nov');
    expect(formatWeekLabel('2026-11-30', '2026-12-06')).toBe('30 Nov – 6 Dec');
  });

  it('shows booking times as 10am and 2:30pm', () => {
    expect(formatShortTime(new Date(2026, 10, 17, 10, 0).toISOString())).toBe('10am');
    expect(formatShortTime(new Date(2026, 10, 17, 14, 30).toISOString())).toBe('2:30pm');
    expect(formatShortTime(new Date(2026, 10, 17, 12, 0).toISOString())).toBe('12pm');
  });

  it('splits customer times at the midday break, like the design', () => {
    expect(groupTimes(['09:00', '12:00', '12:30', '13:30', '17:00'], ['13:00'])).toEqual({
      morning: ['09:00', '12:00', '12:30'],
      afternoon: ['13:30', '17:00'],
    });
    expect(groupTimes(['09:00', '11:30', '12:00', '16:30'])).toEqual({ morning: ['09:00', '11:30'], afternoon: ['12:00', '16:30'] });
  });
});

describe('checked before saving', () => {
  it('stops a day ending before it starts', () => {
    expect(validateWorkDay({ open: true, start: '09:00', end: '08:00' })).toBe('ends-before-start');
    expect(validateWorkDay({ open: false, start: '09:00', end: '08:00' })).toBeNull();
  });

  it('keeps breaks inside hours, on at least one day', () => {
    const lunch = { label: 'Lunch', start: '13:00', end: '13:30', days: ['mon' as const] };
    expect(validateBreak(lunch, weekly)).toBeNull();
    expect(validateBreak({ ...lunch, end: '12:00' }, weekly)).toBe('ends-before-start');
    expect(validateBreak({ ...lunch, start: '17:30', end: '18:30' }, weekly)).toBe('outside-hours');
    expect(validateBreak({ ...lunch, days: [] }, weekly)).toBe('no-days');
  });
});

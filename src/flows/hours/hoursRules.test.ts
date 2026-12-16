import { describe, expect, it } from 'vitest';
import type { TeamPerson, WeeklyHours } from '@/services/availabilityTypes';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import type { PersonHours, TimeOff } from '@/services/teamHoursTypes';
import { clashDay, compactRange, describeChange, nextTimeOff, shortDay, shortSpan, sortedSummary, workingDaysLong, worksLine } from './hoursRules';

const week = (days: readonly Weekday[], start = '10:00', end = '19:00') => Object.fromEntries(WEEKDAYS.map((day) => [day, { open: days.includes(day), start, end }])) as WeeklyHours;
const TUE_SAT = week(['tue', 'wed', 'thu', 'fri', 'sat']);
const TUE_FRI = week(['tue', 'wed', 'thu', 'fri']);
const change = (weekly: WeeklyHours, canBlockOwnTime = true) => ({ weekly, breaks: [], canBlockOwnTime });
const off = (from: string, to: string, status: TimeOff['status'] = 'blocked'): TimeOff => ({ id: from, from, to, reason: 'leave', status });

describe('team hours text, as in the M-34 design', () => {
  it('shortens times and dates', () => {
    expect(compactRange('09:00', '18:00')).toBe('9–18');
    expect(compactRange('09:30', '18:00')).toBe('9:30–18');
    expect(shortDay('2026-11-20')).toBe('Fri 20');
    expect(shortSpan('2026-11-24', '2026-11-28')).toBe('24–28 Nov');
    expect(shortSpan('2026-11-30', '2026-12-02')).toBe('30 Nov–2 Dec');
  });

  it('says when someone works', () => {
    expect(worksLine('Chioma', TUE_FRI)).toBe('Chioma now works Tuesday to Friday, 10:00–19:00.');
    expect(workingDaysLong(week(['tue', 'thu', 'fri']))).toBe('Tuesday, Thursday and Friday');
    expect(worksLine('Chioma', week([]))).toBe('Chioma has no working days now.');
    expect(worksLine('Chioma', { ...TUE_FRI, fri: { open: true, start: '09:00', end: '12:00' } })).toContain('Fri 9:00–12:00');
  });

  it('describes a change', () => {
    expect(describeChange('Chioma', change(TUE_SAT), change(TUE_SAT))).toBeNull();
    expect(describeChange('Chioma', change(TUE_SAT), change(TUE_FRI))).toEqual({ title: 'Saturday turned off', note: 'Customers can’t book Chioma on Saturdays after this.' });
    expect(describeChange('Chioma', change(TUE_FRI), change(TUE_SAT))?.title).toBe('Saturday turned on');
    expect(describeChange('Chioma', change(TUE_SAT), change(TUE_SAT, false))?.title).toBe('Time off permission changed');
    expect(describeChange('Chioma', change(TUE_SAT), change(week(['tue'])))?.title).toBe('Hours changed');
  });

  it('names the day only when it is the whole reason', () => {
    expect(clashDay(TUE_SAT, TUE_FRI)).toBe('Saturday');
    expect(clashDay(TUE_SAT, week(['tue', 'wed']))).toBeNull();
  });
});

describe('what happened to the bookings', () => {
  const joy: TeamPerson = { id: 'm4', name: 'Joy', role: 'staff' };
  const ngozi: TeamPerson = { id: 'm1', name: 'Ngozi', role: 'owner' };

  it('says who has whom', () => {
    expect(sortedSummary([{ customerFirstName: 'Tola', takenBy: joy }, { customerFirstName: 'Funke', takenBy: ngozi }])).toEqual({
      title: '2 bookings moved',
      body: 'Tola now has Joy and Funke has you. Both got a WhatsApp message.',
    });
  });

  it('covers rebooking, alone and mixed', () => {
    expect(sortedSummary([{ customerFirstName: 'Tola', takenBy: null }])).toEqual({ title: '1 customer asked to rebook', body: 'Tola was asked to rebook. They got a WhatsApp message.' });
    expect(sortedSummary([{ customerFirstName: 'Tola', takenBy: joy }, { customerFirstName: 'Funke', takenBy: null }])?.title).toBe('2 bookings sorted');
    expect(sortedSummary([])).toBeNull();
  });
});

describe('next time off', () => {
  const person = (timeOff: TimeOff[]): PersonHours => ({ id: 'm2', name: 'Chioma', role: 'staff', weekly: TUE_SAT, breaks: [], timeOff, canBlockOwnTime: true });

  it('skips what is waiting, over or far away', () => {
    const today = '2026-11-17';
    expect(nextTimeOff(person([off('2026-11-18', '2026-11-18', 'waiting'), off('2026-11-20', '2026-11-20')]), today)?.from).toBe('2026-11-20');
    expect(nextTimeOff(person([off('2027-03-01', '2027-03-05')]), today)).toBeNull();
  });
});

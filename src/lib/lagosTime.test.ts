import { describe, expect, it } from 'vitest';
import { addDaysToKey, lagosClockFromUtc, lagosIso, formatDayKey, formatHourShort, formatLagosDayTime, formatLagosTime, formatSoon, lagosDateKey, lagosMinutes, monthOf } from './lagosTime';

describe('lagos time', () => {
  it('reads times in Lagos, an hour ahead of UTC', () => {
    expect(formatLagosTime('2026-12-22T09:30:00.000Z')).toBe('10:30 am');
    expect(formatLagosTime('2026-12-22T11:00:00.000Z')).toBe('12:00 pm');
    expect(formatLagosTime('2026-12-21T23:00:00.000Z')).toBe('12:00 am');
    expect(lagosMinutes('2026-12-22T09:30:00.000Z')).toBe(630);
  });

  it('puts late UTC times on the next Lagos day', () => {
    expect(lagosDateKey('2026-12-22T23:30:00.000Z')).toBe('2026-12-23');
    expect(lagosDateKey('2026-12-22T10:00:00.000Z')).toBe('2026-12-22');
  });

  it('formats days the way the design does', () => {
    expect(formatDayKey('2026-12-22')).toBe('Tue 22 Dec');
    expect(monthOf('2026-12-22')).toBe('December 2026');
    expect(formatLagosDayTime('2026-12-22T09:30:00.000Z')).toBe('Tue 22 Dec, 10:30 am');
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('says today, tomorrow, a weekday, then the date', () => {
    const now = new Date('2026-12-22T08:00:00.000Z');
    expect(formatSoon('2026-12-22T14:00:00.000Z', now)).toBe('today, 3:00 pm');
    expect(formatSoon('2026-12-23T09:30:00.000Z', now)).toBe('tomorrow, 10:30 am');
    expect(formatSoon('2026-12-24T08:00:00.000Z', now)).toBe('Thu, 9:00 am');
    expect(formatSoon('2027-01-05T08:00:00.000Z', now)).toBe('Tue 5 Jan, 9:00 am');
  });

  it('writes opening hours short', () => {
    expect(formatHourShort('09:00')).toBe('9am');
    expect(formatHourShort('18:30')).toBe('6:30pm');
  });
});

describe('lagosIso', () => {
  it('turns a Lagos wall time into UTC', () => {
    expect(lagosIso('2026-12-22', '10:30')).toBe('2026-12-22T09:30:00.000Z');
    expect(lagosIso('2026-12-22', '00:30')).toBe('2026-12-21T23:30:00.000Z');
  });
});

describe('lagosClockFromUtc', () => {
  it('reads a UTC time of day as Lagos time', () => {
    expect(lagosClockFromUtc('1970-01-01T08:00:00.000Z')).toBe('09:00');
    expect(lagosClockFromUtc('1970-01-01T23:30:00.000Z')).toBe('00:30');
    expect(lagosClockFromUtc(null)).toBeNull();
  });
});

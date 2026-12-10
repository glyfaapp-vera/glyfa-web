import { describe, expect, it } from 'vitest';
import { firstClash, formatLength, formatLogTime, formatMinutesAsClock, formatSlotSpan, formatSlotTime, holdActive, holdSecondsLeft, isoAt } from './slots';

// vitest config pins TZ to Africa/Lagos (UTC+1)
const at = (time: string) => isoAt('2026-11-17', time);

describe('slot formats', () => {
  it('always shows minutes on a slot time', () => {
    expect(formatSlotTime(at('14:00'))).toBe('2:00pm');
    expect(formatSlotTime(at('09:30'))).toBe('9:30am');
    expect(formatSlotTime(at('12:00'))).toBe('12:00pm');
  });

  it('shares the suffix across a span unless it crosses noon', () => {
    expect(formatSlotSpan(at('14:00'), at('17:00'))).toBe('2:00–5:00pm');
    expect(formatSlotSpan(at('11:00'), at('14:00'))).toBe('11:00am–2:00pm');
  });

  it('reads service lengths the way the design does', () => {
    expect(formatLength(180)).toBe('3 hours');
    expect(formatLength(60)).toBe('1 hour');
    expect(formatLength(90)).toBe('1 hour 30 min');
    expect(formatLength(45)).toBe('45 min');
  });

  it('logs to the second and steps in minutes', () => {
    expect(formatLogTime(new Date(2026, 10, 17, 14, 1, 58).toISOString())).toBe('2:01:58pm');
    expect(formatMinutesAsClock(15 * 60)).toBe('3:00pm');
    expect(formatMinutesAsClock(0)).toBe('12:00am');
  });
});

describe('clashes and holds', () => {
  const booking = { staffId: 'm2', startsAt: at('17:00'), endsAt: at('17:45') };

  it('finds a booking the block would cover, for the same person only', () => {
    expect(firstClash({ staffId: 'm2', startsAt: at('15:00'), endsAt: at('17:30') }, [booking])).toBe(booking);
    expect(firstClash({ staffId: 'm3', startsAt: at('15:00'), endsAt: at('17:30') }, [booking])).toBeNull();
  });

  it('lets a block end exactly when a booking starts', () => {
    expect(firstClash({ staffId: 'm2', startsAt: at('15:00'), endsAt: at('17:00') }, [booking])).toBeNull();
  });

  it('counts a hold down and then lets it go', () => {
    const expiresAt = new Date(Date.parse(at('14:10'))).toISOString();
    expect(holdSecondsLeft(expiresAt, Date.parse(at('14:00')))).toBe(600);
    expect(holdSecondsLeft(expiresAt, Date.parse(at('14:20')))).toBe(0);
    expect(holdActive({ expiresAt }, new Date(at('14:09')))).toBe(true);
    expect(holdActive({ expiresAt }, new Date(at('14:10')))).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { everBooked, longDay, resumeDay, retiredWhen, shortLength } from './lifecycleRules';

describe('pausing', () => {
  it('counts from today, and never reopens today or earlier', () => {
    expect(resumeDay('week', '2027-01-10', '2026-12-17')).toBe('2026-12-24');
    expect(resumeDay('fortnight', '2027-01-10', '2026-12-17')).toBe('2026-12-31');
    expect(resumeDay('date', '2027-01-10', '2026-12-17')).toBe('2027-01-10');
    expect(resumeDay('date', '2026-12-17', '2026-12-17')).toBe('2026-12-18');
  });

  it('writes the day in full', () => {
    expect(longDay('2027-01-10')).toBe('Sun 10 Jan 2027');
  });
});

it('shortens lengths', () => {
  expect([45, 60, 90, 240].map(shortLength)).toEqual(['45 min', '1 hr', '1 hr 30 min', '4 hrs']);
});

it('says when something was retired: the day lately, then the month', () => {
  const now = new Date(2026, 11, 20, 12);
  expect(retiredWhen(new Date(2026, 11, 19).toISOString(), now)).toBe('19 Dec');
  expect(retiredWhen(new Date(2026, 9, 3).toISOString(), now)).toBe('Oct');
  expect(retiredWhen(new Date(2025, 9, 3).toISOString(), now)).toBe('Oct 2025');
});

it('counts a service with only visits to come as booked', () => {
  expect(everBooked({ upcoming: 1, past: 0 })).toBe(true);
  expect(everBooked({ upcoming: 0, past: 0 })).toBe(false);
});

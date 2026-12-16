import { describe, expect, it } from 'vitest';
import { firstName, sinceMonth, stamp, visitDay } from './customerRules';

const at = (year: number, month: number, day: number, hour = 9, minute = 0) => new Date(year, month - 1, day, hour, minute).toISOString();

describe('customer dates and names', () => {
  it('writes them the way the design does', () => {
    expect(firstName('Ada Okafor')).toBe('Ada');
    expect(visitDay(at(2026, 11, 17))).toBe('Tue 17 Nov');
    expect(stamp(at(2026, 12, 15, 11, 2))).toBe('15 Dec, 11:02am');
    expect(stamp(at(2026, 12, 15, 16, 10))).toBe('15 Dec, 4:10pm');
  });

  it('names the year only when it is another one', () => {
    const now = new Date(2026, 11, 16);
    expect(sinceMonth(at(2026, 8, 2), now)).toBe('Aug');
    expect(sinceMonth(at(2025, 8, 2), now)).toBe('Aug 2025');
  });
});

import { describe, expect, it } from 'vitest';
import { firstName, gapText, isLapsed, isNewCustomer, isRegular, lastSeen, sinceMonth, stamp, visitDay, weeksSince } from './customerRules';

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

describe('M-06 groups', () => {
  const now = new Date(2026, 11, 28, 12, 0);
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

  it('calls someone a regular after four visits, unless they stopped coming', () => {
    expect(isRegular({ visitCount: 12, lastVisitAt: ago(14) }, now)).toBe(true);
    expect(isRegular({ visitCount: 3, lastVisitAt: ago(14) }, now)).toBe(false);
    expect(isRegular({ visitCount: 6, lastVisitAt: ago(63) }, now)).toBe(false);
    expect(isRegular({ visitCount: null, lastVisitAt: null }, now)).toBe(false);
  });

  it('calls someone new in their first month with one visit or none', () => {
    expect(isNewCustomer({ visitCount: 1, addedAt: ago(2) }, now)).toBe(true);
    expect(isNewCustomer({ visitCount: 1, addedAt: ago(40) }, now)).toBe(false);
    expect(isNewCustomer({ visitCount: 3, addedAt: ago(2) }, now)).toBe(false);
  });

  it('says someone was not seen lately after 8 weeks', () => {
    expect(isLapsed({ lastVisitAt: ago(56) }, now)).toBe(true);
    expect(isLapsed({ lastVisitAt: ago(55) }, now)).toBe(false);
    expect(isLapsed({ lastVisitAt: null }, now)).toBe(false);
    expect(weeksSince(ago(63), now)).toBe(9);
  });

  it('words the last visit the way the design does', () => {
    expect(lastSeen(ago(1), now)).toBe('yesterday');
    expect(lastSeen(ago(8), now)).toBe('last week');
    expect(lastSeen(ago(15), now)).toBe('2 weeks ago');
    expect(lastSeen(ago(63), now)).toBe('9 weeks ago');
    expect(gapText(42)).toBe('6 weeks');
    expect(gapText(5)).toBe('1 week');
  });
});

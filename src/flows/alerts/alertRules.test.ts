import { describe, expect, it } from 'vitest';
import type { Alert } from '@/services/alertTypes';
import { clock, daysBefore, grouped, lineOf, matches, titleOf, visitLength } from './alertRules';

const day = (offset: number, hour: number) => {
  const date = new Date(2026, 11, 19 + offset, hour, 0, 0, 0);
  return date.toISOString();
};
const base: Alert = { id: 'a', kind: 'cancelled', at: day(0, 8), read: false, needsYou: true, customer: { name: 'Bisi Adeyemi', phone: null }, service: 'Wash and set', staffName: 'Blessing', startsAt: day(2, 10), endsAt: day(2, 11) };
const now = new Date(2026, 11, 19, 12);

describe('alert wording', () => {
  it('names the customer by first name', () => {
    expect(titleOf(base, false)).toBe('Bisi cancelled Wash and set');
    expect(titleOf(base, true)).toBe('Bisi cancelled');
    expect(titleOf({ ...base, kind: 'paid', amount: 5000 }, false)).toBe('Bisi paid ₦5,000 deposit');
  });

  it('shows a move as from and to', () => {
    expect(lineOf({ ...base, kind: 'move-request', wasStartsAt: day(0, 14), startsAt: day(2, 11) }, false, now)).toBe('Sat 2:00pm → Mon 11:00am');
  });

  it('writes times the way the design does', () => {
    expect(clock(day(0, 0))).toBe('12:00am');
    expect(clock(day(0, 13))).toBe('1:00pm');
    expect(visitLength(60)).toBe('1 hour');
    expect(visitLength(150)).toBe('2 hours 30 min');
    expect(visitLength(45)).toBe('45 min');
  });
});

describe('alert lists', () => {
  it('groups needs you first, then today, then earlier', () => {
    const list = [base, { ...base, id: 'b', needsYou: false }, { ...base, id: 'c', needsYou: false, at: day(-1, 9) }];
    expect(grouped(list, now).map((group) => [group.key, group.items.map((alert) => alert.id)])).toEqual([
      ['needs', ['a']],
      ['today', ['b']],
      ['earlier', ['c']],
    ]);
  });

  it('leaves out empty groups', () => {
    expect(grouped([{ ...base, needsYou: false }], now).map((group) => group.key)).toEqual(['today']);
  });

  it('filters by needs you and money', () => {
    expect(matches(base, 'needs')).toBe(true);
    expect(matches(base, 'money')).toBe(false);
    expect(matches({ ...base, kind: 'paid' }, 'money')).toBe(true);
  });

  it('counts the days from the alert to the visit', () => {
    expect(daysBefore(base)).toBe(2);
  });
});

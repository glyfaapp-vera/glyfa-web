import { describe, expect, it } from 'vitest';
import type { OwnerVisit } from '@/services/visitTypes';
import { canMarkNoShow, gapWeeks, suggestNext, visitState, whenSaid } from './visitRules';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const visit = (change: Partial<OwnerVisit> = {}): OwnerVisit => ({
  id: 'v',
  startsAt: at(17, 10),
  endsAt: at(17, 12),
  service: 'Braids',
  price: 8000,
  minutes: 120,
  staffId: 'm2',
  staffName: 'Chioma',
  customer: { id: 'c1', name: 'Ada Okafor', phone: '+2348035550142', visits: 12, missed: 0, usualGapDays: 42 },
  bookedVia: 'link',
  status: 'confirmed',
  marks: null,
  move: null,
  waiting: null,
  cancelled: null,
  job: null,
  ...change,
});

describe('visit state', () => {
  const before = new Date(2026, 11, 17, 9, 0);
  const after = new Date(2026, 11, 17, 10, 40);
  it('reads the state the screens need', () => {
    expect(visitState(visit(), before)).toBe('upcoming');
    expect(visitState(visit(), after)).toBe('due');
    expect(visitState(visit({ status: 'pending' }), after)).toBe('waiting');
    expect(visitState(visit({ status: 'cancelled' }), after)).toBe('cancelled');
    expect(visitState(visit({ marks: { arrivedAt: at(17, 10), doneAt: at(17, 12), noShowAt: null } }), after)).toBe('done');
    expect(visitState(visit({ marks: { arrivedAt: null, doneAt: null, noShowAt: at(17, 10, 30) } }), after)).toBe('no-show');
    expect(visitState(visit({ move: { startsAt: at(19, 11), endsAt: at(19, 13), sentAt: at(16, 9), remindedAt: null } }), before)).toBe('moving');
  });

  it('is due from 15 minutes before the start', () => {
    expect(visitState(visit(), new Date(2026, 11, 17, 9, 44))).toBe('upcoming');
    expect(visitState(visit(), new Date(2026, 11, 17, 9, 45))).toBe('due');
    expect(canMarkNoShow(visit(), new Date(2026, 11, 17, 9, 50))).toBe(false);
  });

  it('follows the job once it starts', () => {
    const job = { startedAt: at(17, 10, 4), price: 8000, extras: [], stock: [], finishedAt: null, paidBy: null, sentAt: null, remindedAt: null, confirmedAt: null, confirmedBy: null, issue: null };
    expect(visitState(visit({ job }), after)).toBe('in-progress');
    expect(visitState(visit({ job: { ...job, finishedAt: at(17, 12), paidBy: 'cash' } }), after)).toBe('confirming');
    expect(visitState(visit({ job: { ...job, finishedAt: at(17, 12), issue: { reasons: ['price'], note: '', at: at(17, 13) } } }), after)).toBe('issue');
    expect(visitState(visit({ job: { ...job, finishedAt: at(17, 12), confirmedAt: at(17, 13), confirmedBy: 'customer' } }), after)).toBe('confirmed');
  });

  it('allows didn’t come only after the start', () => {
    expect(canMarkNoShow(visit(), before)).toBe(false);
    expect(canMarkNoShow(visit(), after)).toBe(true);
  });
});

describe('next visit', () => {
  it('suggests the usual gap later, at the same time when it’s free', () => {
    const days = [
      { date: '2027-01-27', times: [at(27, 9).replace('2026-12', '2027-01')] },
      { date: '2027-01-28', times: [new Date(2027, 0, 28, 10).toISOString(), new Date(2027, 0, 28, 13).toISOString()] },
    ];
    // 17 Dec + 42 days = 28 Jan
    expect(suggestNext(visit(), 42, days)).toBe(new Date(2027, 0, 28, 10).toISOString());
  });

  it('takes the first free start after the target when the time is taken', () => {
    const days = [{ date: '2027-01-29', times: [new Date(2027, 0, 29, 15).toISOString()] }];
    expect(suggestNext(visit(), 42, days)).toBe(new Date(2027, 0, 29, 15).toISOString());
    expect(suggestNext(visit(), 42, [])).toBeNull();
  });

  it('words gaps and moments', () => {
    expect(gapWeeks(42)).toBe('6 weeks');
    expect(gapWeeks(null)).toBeNull();
    const now = new Date(2026, 11, 17, 12, 0);
    expect(whenSaid(at(17, 9, 12), now)).toBe('today, 9:12 am');
    expect(whenSaid(at(16, 9, 30), now)).toBe('yesterday, 9:30 am');
  });
});

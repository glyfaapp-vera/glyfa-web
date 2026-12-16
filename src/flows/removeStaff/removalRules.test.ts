import { describe, expect, it } from 'vitest';
import type { CalendarBooking, TeamPerson } from '@/services/availabilityTypes';
import type { BookingToSort } from '@/services/teamHoursTypes';
import { giveAllTo, outcomesLine, outcomeSummary, quickTakers } from './removalRules';

const joy: TeamPerson = { id: 'joy', name: 'Joy', role: 'staff' };
const ngozi: TeamPerson = { id: 'ngozi', name: 'Ngozi', role: 'owner' };
const item = (id: string, takers: TeamPerson[]): BookingToSort => ({ booking: { id } as CalendarBooking, takers, onlyThem: takers.length === 0 });
const bookings = [item('a', [joy, ngozi]), item('b', []), item('c', [ngozi])];

describe('give all I can to', () => {
  it('offers staff who can take at least one', () => {
    expect(quickTakers(bookings)).toEqual([joy]);
  });

  it('only changes the ones they can take', () => {
    expect(giveAllTo('joy', bookings, { b: { kind: 'rebook' } })).toEqual({ a: { kind: 'give', memberId: 'joy' }, b: { kind: 'rebook' } });
  });
});

const outcomes = [
  { customerFirstName: 'Tola', kind: 'give' as const, takenBy: joy },
  { customerFirstName: 'Ada', kind: 'rebook' as const, takenBy: null },
  { customerFirstName: 'Funke', kind: 'give' as const, takenBy: ngozi },
];

describe('what was decided', () => {
  it('reads as one line while removing', () => {
    expect(outcomesLine(outcomes)).toBe('Tola → Joy, Funke → Ngozi, Ada asked to rebook');
  });

  it('is summed up once done', () => {
    expect(outcomeSummary({ outcomes })).toEqual({ moved: '2 bookings moved to Joy and Ngozi', asked: 'Ada asked to rebook', cancelled: null });
    expect(outcomeSummary({ outcomes: [{ customerFirstName: 'Ada', kind: 'cancel', takenBy: null }] }).cancelled).toBe('Ada’s visit cancelled');
  });
});

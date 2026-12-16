import { describe, expect, it } from 'vitest';
import type { PublicService } from '@/services/publicProfileTypes';
import { DEFAULT_HOURS } from '../profile/profileRules';
import { depositLine, hoursLine, jobsLabel, lowestPrice, nextFreeLine, todayLine } from './profileFacts';

const service = (depositMode: PublicService['depositMode'], price = 5000): PublicService => ({ id: depositMode, name: 'Braids', minutes: 60, price, depositMode, deposit: 0 });

describe('jobs done', () => {
  it('rounds down from a hundred, so it never claims more than was done', () => {
    expect([0, 7, 99, 100, 124, 1239].map(jobsLabel)).toEqual(['0', '7', '99', '100+', '120+', '1230+']);
  });
});

describe('price and deposit', () => {
  it('starts from the cheapest service', () => {
    expect(lowestPrice([service('none', 8000), service('none', 3000)])).toBe(3000);
    expect(lowestPrice([])).toBeNull();
  });

  it('says how many services need a deposit', () => {
    expect(depositLine([service('required'), service('none')])).toBe('Some services need one');
    expect(depositLine([service('required')])).toBe('All services need one');
    expect(depositLine([service('optional'), service('none')])).toBe('Optional');
    expect(depositLine([service('none')])).toBe('Not needed');
    expect(depositLine([])).toBe('Not needed');
  });
});

describe('times', () => {
  const now = new Date(2026, 10, 17, 9, 0);
  const at = (day: number, hour: number) => new Date(2026, 10, day, hour).toISOString();

  it('names today and tomorrow, then the date', () => {
    expect(nextFreeLine(at(17, 15), now)).toBe('Today, 3pm');
    expect(nextFreeLine(at(18, 10), now)).toBe('Tomorrow, 10am');
    expect(nextFreeLine(at(21, 10), now)).toBe('Sat 21 Nov, 10am');
    expect(nextFreeLine(null, now)).toBe('None this week');
  });

  it('shows today’s hours or closed', () => {
    expect(todayLine({ opens: '09:00', closes: '18:00' })).toBe('9am – 6pm');
    expect(todayLine(null)).toBe('Closed');
  });

  it('shortens the week only when every open day is the same and in a row', () => {
    const same = { ...DEFAULT_HOURS, sat: { open: true, opens: '09:00', closes: '18:00' } };
    expect(hoursLine(same)).toBe('Mon–Sat, 9am to 6pm');
    expect(hoursLine({ ...same, wed: { ...same.wed, open: false } })).toBe('Mon to Tue, Thu to Sat, Wed, Sun closed');
    // Saturday is shorter by default
    expect(hoursLine(DEFAULT_HOURS)).toBe('Mon to Sat, Sun closed');
  });
});

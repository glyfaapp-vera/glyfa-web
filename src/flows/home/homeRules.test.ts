import { describe, expect, it } from 'vitest';
import type { SetupProgress } from '@/services/homeTypes';
import {
  canShareBookingLink,
  firstUnfinishedSetupItem,
  formatBookingDay,
  formatBookingTime,
  formatShortDate,
  greetingFor,
  isSetupFinished,
  setupDoneCount,
} from './homeRules';

// vitest config pins TZ to Africa/Lagos
const local = (hour: number, minute = 0) => new Date(2026, 10, 17, hour, minute);

describe('greeting', () => {
  it.each([
    [6, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [16, 'Good afternoon'],
    [17, 'Good evening'],
    [23, 'Good evening'],
  ])('%i:00 says "%s"', (hour, expected) => {
    expect(greetingFor(local(hour))).toBe(expected);
  });
});

describe('dates and times', () => {
  it('formats the banner date like the design', () => {
    expect(formatShortDate(local(9))).toBe('Tue 17 Nov');
  });

  it('formats booking times', () => {
    expect(formatBookingTime(local(10).toISOString())).toBe('10am');
    expect(formatBookingTime(local(13).toISOString())).toBe('1pm');
    expect(formatBookingTime(local(10, 30).toISOString())).toBe('10:30am');
    expect(formatBookingTime(local(0).toISOString())).toBe('12am');
    expect(formatBookingTime(local(12).toISOString())).toBe('12pm');
    expect(formatBookingDay(local(10).toISOString())).toBe('Tue 17 Nov, 10am');
  });
});

describe('setup checklist', () => {
  const fresh: SetupProgress = { profileDone: 2, profileTotal: 5, servicesCount: 0, payoutAdded: false };

  it('a new owner has nothing done and starts with the profile', () => {
    expect(setupDoneCount(fresh)).toBe(0);
    expect(firstUnfinishedSetupItem(fresh)).toBe('profile');
    expect(isSetupFinished(fresh)).toBe(false);
  });

  it('moves on as each row is finished', () => {
    const profileDone = { ...fresh, profileDone: 5 };
    expect(firstUnfinishedSetupItem(profileDone)).toBe('services');
    expect(firstUnfinishedSetupItem({ ...profileDone, servicesCount: 1 })).toBe('payout');
  });

  it('is finished when all three are done', () => {
    const done = { profileDone: 5, profileTotal: 5, servicesCount: 2, payoutAdded: true };
    expect(isSetupFinished(done)).toBe(true);
    expect(firstUnfinishedSetupItem(done)).toBeNull();
  });

  it('the booking link needs at least one service', () => {
    expect(canShareBookingLink(fresh)).toBe(false);
    expect(canShareBookingLink({ ...fresh, servicesCount: 1 })).toBe(true);
  });
});

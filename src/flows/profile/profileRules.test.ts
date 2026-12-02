import { describe, expect, it } from 'vitest';
import type { BusinessProfile } from '@/services/businessTypes';
import {
  countDone,
  DEFAULT_HOURS,
  firstUnfinished,
  formatFileSize,
  initialsFor,
  rowValue,
  isClockTime,
  summariseHours,
  TIME_OPTIONS,
  todaysHours,
  validateBusinessName,
  validateDayHours,
  validateLogoFile,
} from './profileRules';

const afterSignUp: BusinessProfile = {
  name: "Ngozi's Hair Studio",
  trade: 'Hairdresser',
  location: null,
  hours: null,
  logo: null,
};

const complete: BusinessProfile = {
  ...afterSignUp,
  location: { area: 'Lekki', landmark: '' },
  hours: DEFAULT_HOURS,
  logo: { kind: 'initials' },
};

describe('setup progress', () => {
  it('counts set fields, a freshly signed-up owner is 2 of 5', () => {
    expect(countDone(afterSignUp)).toBe(2);
    expect(countDone(complete)).toBe(5);
  });

  it('continue setup opens the first unfinished row', () => {
    expect(firstUnfinished(afterSignUp)).toBe('location');
    expect(firstUnfinished(complete)).toBeNull();
  });

  it('after saving a row, moves on to the next unfinished one', () => {
    const locationDone = { ...afterSignUp, location: { area: 'Lekki', landmark: '' } };
    expect(firstUnfinished(locationDone, 'location')).toBe('hours');
  });

  it('wraps around to earlier rows that are still to do', () => {
    const onlyNameMissing = { ...complete, name: null };
    expect(firstUnfinished(onlyNameMissing, 'logo')).toBe('name');
  });

  it('choosing initials counts the logo as done', () => {
    expect(countDone({ ...afterSignUp, logo: { kind: 'initials' } })).toBe(3);
  });
});

describe('business name', () => {
  it('needs text, 1 to 50 characters', () => {
    expect(validateBusinessName('   ')).toBe('empty');
    expect(validateBusinessName('a'.repeat(51))).toBe('too-long');
    expect(validateBusinessName('a'.repeat(50))).toBeNull();
    expect(validateBusinessName("Ngozi's Hair Studio")).toBeNull();
  });
});

describe('initials', () => {
  it.each([
    ["Ngozi's Hair Studio", 'NH'],
    ['ade', 'A'],
    ['  bola   tailoring  ', 'BT'],
    ['123 Repairs', 'R'],
    ['', '?'],
  ])('%s -> %s', (name, expected) => {
    expect(initialsFor(name)).toBe(expected);
  });
});

describe('logo file', () => {
  const mb = 1024 * 1024;

  it('accepts PNG and JPG up to 5 MB', () => {
    expect(validateLogoFile({ type: 'image/png', size: 5 * mb })).toBeNull();
    expect(validateLogoFile({ type: 'image/jpeg', size: mb })).toBeNull();
  });

  it('rejects other types and anything over 5 MB', () => {
    expect(validateLogoFile({ type: 'image/gif', size: mb })).toBe('wrong-type');
    expect(validateLogoFile({ type: 'image/png', size: 5 * mb + 1 })).toBe('too-big');
  });

  it('formats sizes like the design', () => {
    expect(formatFileSize(1.2 * mb)).toBe('1.2 MB');
    expect(formatFileSize(350 * 1024)).toBe('350 KB');
  });
});

describe('opening hours', () => {
  it('closing must be after opening', () => {
    expect(validateDayHours({ open: true, opens: '10:00', closes: '09:00' })).toBe('closes-before-opens');
    expect(validateDayHours({ open: true, opens: '10:00', closes: '10:00' })).toBe('closes-before-opens');
    expect(validateDayHours({ open: true, opens: '10:00', closes: '16:00' })).toBeNull();
  });

  it('needs both times on an open day, a closed day is always valid', () => {
    expect(validateDayHours({ open: true, opens: '', closes: '16:00' })).toBe('missing');
    expect(validateDayHours({ open: false, opens: '', closes: '' })).toBeNull();
  });

  it('summarises the default week like the design', () => {
    expect(summariseHours(DEFAULT_HOURS)).toBe('Mon to Sat, Sun closed');
  });

  it('summarises split weeks, all open and all closed', () => {
    const split = { ...DEFAULT_HOURS, wed: { ...DEFAULT_HOURS.wed, open: false } };
    expect(summariseHours(split)).toBe('Mon to Tue, Thu to Sat, Wed, Sun closed');

    const allOpen = { ...DEFAULT_HOURS, sun: { ...DEFAULT_HOURS.sun, open: true } };
    expect(summariseHours(allOpen)).toBe('Open every day');

    const allClosed = Object.fromEntries(
      Object.entries(DEFAULT_HOURS).map(([day, hours]) => [day, { ...hours, open: false }]),
    ) as typeof DEFAULT_HOURS;
    expect(summariseHours(allClosed)).toBe('Closed every day');
  });

  it("shows today's hours for the booking page preview", () => {
    // 1 Dec 2026 is a Tuesday, 6 Dec a Sunday
    expect(todaysHours(DEFAULT_HOURS, new Date(2026, 11, 1))).toBe('Open today 9:00 – 18:00');
    expect(todaysHours(DEFAULT_HOURS, new Date(2026, 11, 6))).toBe('Closed today');
  });
});

describe('time dropdown', () => {
  it('offers every half hour of the day', () => {
    expect(TIME_OPTIONS).toHaveLength(48);
    expect(TIME_OPTIONS[0]).toBe('00:00');
    expect(TIME_OPTIONS[19]).toBe('09:30');
    expect(TIME_OPTIONS[47]).toBe('23:30');
  });

  it('a half-typed time is not a time yet', () => {
    expect(isClockTime('10')).toBe(false);
    expect(isClockTime('9:00')).toBe(false);
    expect(isClockTime('24:00')).toBe(false);
    expect(isClockTime('09:00')).toBe(true);
    expect(validateDayHours({ open: true, opens: '10', closes: '16:00' })).toBe('not-a-time');
  });
});

describe('row text', () => {
  it('shows the saved value, or null when the field is not set', () => {
    expect(rowValue(complete, 'location')).toBe('Lekki');
    expect(rowValue(complete, 'hours')).toBe('Mon to Sat, Sun closed');
    expect(rowValue(complete, 'logo')).toBe('Using initials');
    expect(rowValue(afterSignUp, 'hours')).toBeNull();
  });
});

// pure rules for the business profile screens, kept out of components so they're testable

import {
  BUSINESS_NAME_MAX_LENGTH,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  WEEKDAYS,
  type BusinessProfile,
  type DayHours,
  type OpeningHours,
  type Weekday,
} from '@/services/businessTypes';

export type ProfileField = 'name' | 'trade' | 'location' | 'hours' | 'logo';

/** setup order, also the order "Continue setup" walks through */
export const PROFILE_FIELDS: readonly ProfileField[] = ['name', 'trade', 'location', 'hours', 'logo'];

export function isFieldDone(profile: BusinessProfile, field: ProfileField): boolean {
  return profile[field] !== null;
}

export function countDone(profile: BusinessProfile): number {
  return PROFILE_FIELDS.filter((field) => isFieldDone(profile, field)).length;
}

/** null when everything is set */
export function firstUnfinished(profile: BusinessProfile, after?: ProfileField): ProfileField | null {
  const start = after ? PROFILE_FIELDS.indexOf(after) + 1 : 0;
  const ordered = [...PROFILE_FIELDS.slice(start), ...PROFILE_FIELDS.slice(0, start)];
  return ordered.find((field) => !isFieldDone(profile, field)) ?? null;
}

export function validateBusinessName(input: string): 'empty' | 'too-long' | null {
  const name = input.trim();
  if (!name) return 'empty';
  if (name.length > BUSINESS_NAME_MAX_LENGTH) return 'too-long';
  return null;
}

/** "Ngozi's Hair Studio" -> "NH". first letter of the first two words */
export function initialsFor(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => word.match(/\p{L}/u)?.[0])
    .filter((letter): letter is string => Boolean(letter));
  return letters.slice(0, 2).join('').toUpperCase() || '?';
}

export function validateLogoFile(file: { type: string; size: number }): 'wrong-type' | 'too-big' | null {
  if (!(LOGO_TYPES as readonly string[]).includes(file.type)) return 'wrong-type';
  if (file.size > LOGO_MAX_BYTES) return 'too-big';
  return null;
}

/** "1.2 MB" / "350 KB" */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// design: weekdays 9 to 6, Saturday 10 to 4, Sunday starts closed
export const DEFAULT_HOURS: OpeningHours = {
  mon: { open: true, opens: '09:00', closes: '18:00' },
  tue: { open: true, opens: '09:00', closes: '18:00' },
  wed: { open: true, opens: '09:00', closes: '18:00' },
  thu: { open: true, opens: '09:00', closes: '18:00' },
  fri: { open: true, opens: '09:00', closes: '18:00' },
  sat: { open: true, opens: '10:00', closes: '16:00' },
  sun: { open: false, opens: '09:00', closes: '18:00' },
};

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export const WEEKDAY_LONG: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

/** 24h "HH:MM" */
export function isClockTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** every half hour, "00:00" to "23:30", for the time dropdowns */
export const TIME_OPTIONS: readonly string[] = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, '0');
  return `${hours}:${index % 2 ? '30' : '00'}`;
});

export type DayHoursProblem = 'missing' | 'not-a-time' | 'closes-before-opens';

/** an open day needs two real times, closing after opening */
export function validateDayHours(day: DayHours): DayHoursProblem | null {
  if (!day.open) return null;
  if (!day.opens || !day.closes) return 'missing';
  // the dropdown also takes typed text, e.g. a half-typed "10"
  if (!isClockTime(day.opens) || !isClockTime(day.closes)) return 'not-a-time';
  // "HH:MM" strings compare correctly as text
  if (day.closes <= day.opens) return 'closes-before-opens';
  return null;
}

/** "09:00" -> "9:00" */
export function formatClock(time: string): string {
  return time.replace(/^0(\d)/, '$1');
}

export function formatDayRange(day: DayHours): string {
  return day.open ? `${formatClock(day.opens)} – ${formatClock(day.closes)}` : 'Closed';
}

/** "Mon to Sat, Sun closed" */
export function summariseHours(hours: OpeningHours): string {
  const openDays = WEEKDAYS.filter((day) => hours[day].open);
  const closedDays = WEEKDAYS.filter((day) => !hours[day].open);
  if (openDays.length === 0) return 'Closed every day';
  if (closedDays.length === 0) return 'Open every day';

  // group consecutive open days into runs
  const runs: Weekday[][] = [];
  for (const day of openDays) {
    const lastRun = runs[runs.length - 1];
    const previous = lastRun?.[lastRun.length - 1];
    if (previous && WEEKDAYS.indexOf(day) === WEEKDAYS.indexOf(previous) + 1) lastRun.push(day);
    else runs.push([day]);
  }
  const open = runs
    .map((run) => {
      const first = run[0];
      const last = run[run.length - 1];
      if (!first || !last) return '';
      return first === last ? WEEKDAY_SHORT[first] : `${WEEKDAY_SHORT[first]} to ${WEEKDAY_SHORT[last]}`;
    })
    .join(', ');
  const closed = closedDays.map((day) => WEEKDAY_SHORT[day]).join(', ');
  return `${open}, ${closed} closed`;
}

/** Date.getDay() is 0 for Sunday */
export function weekdayOf(date: Date): Weekday {
  return WEEKDAYS[(date.getDay() + 6) % 7] ?? 'mon';
}

/** "Open today 9:00 – 18:00" or "Closed today" */
export function todaysHours(hours: OpeningHours, now: Date = new Date()): string {
  const today = hours[weekdayOf(now)];
  return today.open ? `Open today ${formatDayRange(today)}` : 'Closed today';
}

export function profilesEqual(a: BusinessProfile, b: BusinessProfile): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// kept here rather than in businessCopy so the rules stay free of screen copy imports
const LOGO_ROW_TEXT = { photo: 'Added', initials: 'Using initials' } as const;

/** text under each row's title. null when the field isn't set */
export function rowValue(draft: BusinessProfile, field: ProfileField): string | null {
  switch (field) {
    case 'name':
      return draft.name;
    case 'trade':
      return draft.trade;
    case 'location':
      return draft.location?.area ?? null;
    case 'hours':
      return draft.hours ? summariseHours(draft.hours) : null;
    case 'logo':
      if (!draft.logo) return null;
      return draft.logo.kind === 'photo' ? LOGO_ROW_TEXT.photo : LOGO_ROW_TEXT.initials;
  }
}

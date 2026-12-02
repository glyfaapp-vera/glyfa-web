// pure rules for Home, kept out of components so they're testable

import type { SetupProgress } from '@/services/homeTypes';

/** before noon morning, before 5pm afternoon, then evening */
export function greetingFor(now: Date): 'Good morning' | 'Good afternoon' | 'Good evening' {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const weekdayDayMonth = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Tue 17 Nov" (Intl adds a comma after the weekday, the design doesn't) */
export function formatShortDate(date: Date): string {
  return weekdayDayMonth.format(date).replace(',', '');
}

/** "10am", "1pm", "10:30am" */
export function formatBookingTime(iso: string): string {
  const date = new Date(iso);
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours < 12 ? 'am' : 'pm';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return minutes ? `${hour12}:${String(minutes).padStart(2, '0')}${suffix}` : `${hour12}${suffix}`;
}

/** "Tue 17 Nov, 10am" */
export function formatBookingDay(iso: string): string {
  return `${formatShortDate(new Date(iso))}, ${formatBookingTime(iso)}`;
}

export type SetupItem = 'profile' | 'services' | 'payout';

export const SETUP_ITEMS: readonly SetupItem[] = ['profile', 'services', 'payout'];

export function isSetupItemDone(setup: SetupProgress, item: SetupItem): boolean {
  switch (item) {
    case 'profile':
      return setup.profileDone >= setup.profileTotal;
    case 'services':
      return setup.servicesCount > 0;
    case 'payout':
      return setup.payoutAdded;
  }
}

export function setupDoneCount(setup: SetupProgress): number {
  return SETUP_ITEMS.filter((item) => isSetupItemDone(setup, item)).length;
}

export function isSetupFinished(setup: SetupProgress): boolean {
  return setupDoneCount(setup) === SETUP_ITEMS.length;
}

/** "Continue setup" opens the first unfinished row */
export function firstUnfinishedSetupItem(setup: SetupProgress): SetupItem | null {
  return SETUP_ITEMS.find((item) => !isSetupItemDone(setup, item)) ?? null;
}

/** gate: sharing the booking link needs at least one service */
export function canShareBookingLink(setup: SetupProgress): boolean {
  return setup.servicesCount > 0;
}

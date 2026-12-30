// one line per thing anyone did in the business, and everything staff were refused (M-46).
// /activity/business/{businessId} on the backend, see real/activityReal

import type { Page } from '@/lib/paging';
import type { BusinessRole } from './businessTypes';

/** what the change was about, for the tabs and the filter */
export type ActivityArea = 'bookings' | 'team' | 'money' | 'settings';

export interface ActivityFact {
  label: string;
  value: string;
}

export interface ActivityEntry {
  id: string;
  /** 'request' = staff asked the owner to change a booking, still waiting */
  kind: 'change' | 'refused' | 'request';
  /** reads after the name: "marked Ada arrived" */
  summary: string;
  actorName: string;
  /** a customer, when they booked through the link */
  actorRole: BusinessRole | 'customer';
  /** to message them. left out for the owner */
  actorPhone?: string;
  /** ISO 8601 */
  at: string;
  /** bookings when left out */
  area?: ActivityArea;
  /** shown before the time instead of the area: "Services", "Transfer", "Card" */
  label?: string;
  /** naira that came in, for a money change */
  amount?: number;
  /** a refused attempt: why, short ("staff can’t give discounts") and in full */
  reason?: string;
  reasonLong?: string;
  /** the change at a glance: "Price changed", "Knotless braids", before and after */
  headline?: string;
  subject?: string;
  before?: string;
  after?: string;
  /** what else is known about it, in the detail */
  facts?: ActivityFact[];
  /** the line under the detail: what it means now */
  outcome?: string;
  /** the phone or computer it was done from */
  device?: string;
  /** a refused attempt: the setting that would allow it */
  fix?: { label: string; to: string };
  /** the booking it was about */
  booking?: { service: string; startsAt: string; staffId: string };
  /** what staff wrote to the owner */
  note?: string;
}

export type ActivityPeriod = 'today' | 'week' | 'month' | 'dates';

export interface ActivityQuery {
  area: ActivityArea | null;
  /** an actor's name. null for everyone */
  who: string | null;
  refusedOnly: boolean;
  period: ActivityPeriod | null;
  /** "YYYY-MM-DD", for picked dates */
  from: string | null;
  to: string | null;
}

export const NO_FILTER: ActivityQuery = { area: null, who: null, refusedOnly: false, period: null, from: null, to: null };

export interface ActivityWeek {
  /** Monday to Sunday */
  days: number[];
  refused: number;
  /** people who did anything */
  active: number;
}

export interface ActivityApi {
  /** newest first. the owner sees everyone, staff only themselves */
  listActivity(input: { page: number; query: ActivityQuery }): Promise<Page<ActivityEntry> & { amount: number }>;
  getEntry(id: string): Promise<ActivityEntry>;
  /** this week, for the chart. owner only */
  getWeek(): Promise<ActivityWeek>;
  /** everyone who appears in the log, for the filter. owner only */
  listPeople(): Promise<string[]>;
}

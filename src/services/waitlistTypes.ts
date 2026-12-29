// the waitlist for a full day (M-21). a freed time is held for 15 minutes for the first person in line,
// then offered to the next. the customer's side needs no sign-in: the entry's id is the key, from their
// WhatsApp message. times are ISO 8601, dates "YYYY-MM-DD", money whole naira

import type { ConfirmedBooking } from './customerBookingTypes';

export type DayPart = 'morning' | 'afternoon' | 'evening';

export interface WaitlistRequest {
  serviceId: string;
  /** null = anyone */
  memberId: string | null;
  date: string;
  /** empty = any time */
  parts: DayPart[];
  /** also tell them about the next open day if this one stays full */
  nextDayToo: boolean;
  name: string;
  /** E.164 */
  phone: string;
}

/** a time held for them right now (M-21.3) */
export interface WaitlistOffer {
  startsAt: string;
  endsAt: string;
  memberName: string;
  price: number;
  /** the hold ends then, and it goes to the next person */
  expiresAt: string;
}

export interface WaitlistEntry {
  id: string;
  businessSlug: string;
  customerFirstName: string;
  service: string;
  minutes: number;
  memberName: string | null;
  date: string;
  parts: DayPart[];
  /** 1 = next to be offered */
  position: number;
  status: 'waiting' | 'offered' | 'booked' | 'left';
  offer: WaitlistOffer | null;
  /** set once they took a time */
  booking: ConfirmedBooking | null;
}

/** one person waiting, for the owner (M-21.4) */
export interface WaitingPerson {
  id: string;
  name: string;
  service: string;
  parts: DayPart[];
  memberName: string | null;
  position: number;
  /** what they've been offered and not yet answered */
  offeredAt: string | null;
}

export interface DayWaitlist {
  date: string;
  /** the day has no free time left for its services */
  full: boolean;
  autoOffer: boolean;
  people: WaitingPerson[];
  /** the last freed time, for the note under the list */
  lastFreed: { startsAt: string; staffName: string; offeredTo: string } | null;
}

export interface WaitlistApi {
  /** customer side, no sign-in */
  join(slug: string, request: WaitlistRequest): Promise<WaitlistEntry>;
  getEntry(id: string): Promise<WaitlistEntry>;
  leave(id: string): Promise<WaitlistEntry>;
  /** 'conflict' when the hold ran out */
  take(id: string): Promise<WaitlistEntry>;
  skip(id: string): Promise<WaitlistEntry>;
  /** owner side */
  getDay(date: string): Promise<DayWaitlist>;
  /** how many wait on each day in a range, for the calendar */
  countDays(from: string, to: string): Promise<Record<string, number>>;
  setAutoOffer(on: boolean): Promise<boolean>;
}

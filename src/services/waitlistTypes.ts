// the waitlist for a full day (M-21). a freed time is held for 15 minutes for the first person in line,
// then offered to the next. joining checks the number with a code first (30 Dec). the customer's side
// needs no sign-in: the entry's id is the key, from their WhatsApp message. times are ISO 8601, dates
// "YYYY-MM-DD", money whole naira

import type { BookingAttempt, CodeChannel, ConfirmedBooking, NextStep } from './customerBookingTypes';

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
  /** the service, for carrying on with a deposit. missing on entries saved before it was kept */
  serviceId?: string;
  memberId?: string | null;
  /** took the time, but it still needs a deposit: the booking steps carry on from here */
  continueWith?: { attempt: BookingAttempt; step: NextStep } | null;
}

/** the offer message's link: /b/{slug}/waitlist-offer?entryId=…&token=… */
export interface OfferLink {
  slug: string;
  token: string;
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

/** a code sent to check the number before joining (M-21.1b) */
export interface WaitlistCheck {
  entryId: string;
  /** E.164 */
  phone: string;
  channel: CodeChannel;
  /** ms epoch: a new code can be asked for after this */
  resendAt: number;
  /** what was sent, for asking again */
  slug: string;
  request: WaitlistRequest;
}

export type WaitlistVerify = { status: 'ok'; entry: WaitlistEntry } | { status: 'wrong'; triesLeft: number | null } | { status: 'expired' };

/** what the backend can do yet. the screens leave the rest out */
export interface WaitlistSupport {
  /** "Also tell me about Thu 24" */
  nextDay: boolean;
  /** the customer leaving the list */
  leave: boolean;
  /** reading their place in line again later, from their link */
  readEntry: boolean;
}

export interface WaitlistApi {
  support: WaitlistSupport;
  /** customer side, no sign-in. sends a code to the number; nothing is joined until it's checked */
  startJoin(slug: string, request: WaitlistRequest, channel: CodeChannel): Promise<WaitlistCheck>;
  resendJoin(check: WaitlistCheck, channel: CodeChannel): Promise<WaitlistCheck>;
  /** 'conflict' when they're already waiting for that day */
  verifyJoin(check: WaitlistCheck, code: string): Promise<WaitlistVerify>;
  /** with the offer link's token, the time held for them */
  getEntry(id: string, link?: OfferLink): Promise<WaitlistEntry>;
  leave(id: string): Promise<WaitlistEntry>;
  /** 'conflict' when the hold ran out */
  take(id: string, link?: OfferLink): Promise<WaitlistEntry>;
  /** only what changed: they're back to waiting, with no offer */
  skip(id: string, link?: OfferLink): Promise<Partial<WaitlistEntry> & Pick<WaitlistEntry, 'status' | 'offer'>>;
  /** owner side */
  getDay(date: string): Promise<DayWaitlist>;
  /** how many wait on each day in a range, for the calendar */
  countDays(from: string, to: string): Promise<Record<string, number>>;
  setAutoOffer(on: boolean): Promise<boolean>;
}

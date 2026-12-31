// one visit from the owner's side (M-18, M-19): moving it, cancelling it, whether the customer came,
// and offering their next visit. the customer confirms every new time themselves, never the owner

import type { BookingStatus, VisitMarks } from './homeTypes';
import type { Job } from './jobTypes';

/** a new time sent to the customer. the old time stays booked until they confirm */
export interface MoveRequest {
  /** ISO 8601 */
  startsAt: string;
  endsAt: string;
  /** when it was sent, and the one reminder */
  sentAt: string;
  remindedAt: string | null;
}

/** waiting for the customer: a booking the owner offered (M-18.3, 18.4) */
export interface Waiting {
  sentAt: string;
  /** one reminder after 24 hours */
  remindedAt: string | null;
  /** the time is let go if they haven't confirmed by then (48 hours) */
  freesAt: string;
}

export type CancelReason = 'customer' | 'staff' | 'closed' | 'other';

export interface VisitCustomer {
  /** null when the visit isn't linked to a saved customer */
  id: string | null;
  name: string;
  phone: string | null;
  /** visits so far, and how many they missed. null when not known */
  visits: number | null;
  missed: number | null;
  /** days between their visits, usually. null with fewer than two */
  usualGapDays: number | null;
}

export interface OwnerVisit {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  endsAt: string;
  service: string;
  /** the service's price now, naira. null when it isn't offered any more */
  price: number | null;
  minutes: number;
  staffId: string;
  staffName: string;
  customer: VisitCustomer;
  bookedVia: 'link' | 'team' | null;
  /** pending = waiting for the customer to confirm */
  status: BookingStatus;
  marks: VisitMarks | null;
  move: MoveRequest | null;
  waiting: Waiting | null;
  cancelled: { reason: CancelReason; at: string } | null;
  /** M-20, M-05: null until the job starts */
  job: Job | null;
}

export interface FreeDay {
  /** "YYYY-MM-DD", the device's own calendar day */
  date: string;
  /** ISO starts that fit the whole service */
  times: string[];
}

export interface NextVisitInput {
  service: string;
  /** null = anyone free then */
  staffId: string | null;
  startsAt: string;
}

export interface VisitApi {
  /**
   * what the backend can do. manage = moving, cancelling, marking, the job and a next visit; their
   * buttons are left out where it can't. messages = what was sent about the visit (M-40.3)
   */
  support: { manage: boolean; messages: boolean };
  /** owner only. 'not-found' for a visit that isn't there */
  getVisit(id: string): Promise<OwnerVisit>;
  /** free starts for a service length, with one person or anyone; leaves this visit's own time free */
  freeTimes(input: { staffId: string | null; minutes: number; from: string; to: string; exceptVisitId?: string }): Promise<FreeDay[]>;
  /** M-19.3. sends the new time to the customer */
  proposeMove(id: string, startsAt: string): Promise<OwnerVisit>;
  remindMove(id: string): Promise<OwnerVisit>;
  /** takes the new time back; the old one stays */
  withdrawMove(id: string): Promise<OwnerVisit>;
  /** M-19.5. the customer gets a message; with offerNewTime they also get the booking link */
  cancelVisit(id: string, reason: CancelReason, offerNewTime: boolean): Promise<OwnerVisit>;
  /** M-19.6. only after the start time */
  markCame(id: string): Promise<OwnerVisit>;
  markNoShow(id: string): Promise<OwnerVisit>;
  /** M-18.1/18.2. sends the customer a time to confirm; returns the waiting visit */
  offerNext(id: string, input: NextVisitInput): Promise<OwnerVisit>;
  /** M-18.4 */
  remindWaiting(id: string): Promise<OwnerVisit>;
  /** lets the time go before the 48 hours are up */
  freeWaiting(id: string): Promise<OwnerVisit>;
}

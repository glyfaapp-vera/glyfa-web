// the customer's own booking, opened from the link in their WhatsApp message (C-10, C-12). no sign-in:
// the link's token is the key. money is whole naira, times are ISO 8601 (UTC)

import type { BookingAttempt, BookingBusiness, CodeChannel, ConfirmedBooking, NextStep } from './customerBookingTypes';
import type { IssueReason, JobExtra, PaidBy } from './jobTypes';
import type { ContactPrefs } from './messageTypes';

export type CustomerVisitStatus =
  /** booked and still ahead */
  | 'booked'
  | 'cancelled'
  /** the business finished the job and asked them to confirm (C-12.1) */
  | 'to-confirm'
  | 'confirmed'
  /** they said something's wrong; open until it's sorted out */
  | 'questioned'
  /** gone by without a job to confirm */
  | 'past';

export interface CustomerVisit {
  token: string;
  business: BookingBusiness;
  /** who reads a "something's wrong" message: "Ngozi" */
  ownerFirstName: string;
  customerFirstName: string;
  serviceId: string;
  service: string;
  memberId: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
  price: number;
  /** "GLY-5107" */
  code: string;
  status: CustomerVisitStatus;
  /** changes and cancelling are free until then. null once it's passed */
  freeUntil: string | null;
  /** the finished job, for C-12 */
  job: { extras: JobExtra[]; total: number; paidBy: PaidBy | null } | null;
}

/** C-14.1: the same again, with the same person */
export interface RebookOffer {
  serviceId: string;
  service: string;
  minutes: number;
  price: number;
  staffId: string;
  staffName: string;
  staffPhotoUrl: string | null;
  /** days between their visits, usually. null with fewer than two */
  usualGapDays: number | null;
  /** that person's next free starts, near their usual gap, at most one a day */
  times: string[];
}

/** C-14.0: a code sent to a number that booked at the business before */
export interface ReturningCheck {
  id: string;
  /** sent back with the code */
  token: string;
  channel: CodeChannel;
  /** epoch ms when the code can be sent again */
  resendAt: number;
}

export type ReturningResult =
  /** the key to their last visit, for C-14.1 Book again */
  | { status: 'ok'; visitToken: string }
  | { status: 'wrong'; triesLeft: number | null }
  | { status: 'expired' };

export type CancelWhy = 'cant-make-it' | 'found-another' | 'other';

/** C-14.1 Book it: booked, or on to the deposit with the time held */
export type RebookResult = { status: 'booked'; booking: ConfirmedBooking } | { status: 'deposit'; attempt: BookingAttempt; step: NextStep };

export interface CustomerVisitApi {
  /** what the backend can do yet: changing, cancelling and the finished job wait for it */
  support: { manage: boolean };
  /** 'not-found' for a link that isn't valid any more */
  getVisit(token: string): Promise<CustomerVisit>;
  /** C-10.1, inside the free window: a free start with the same person */
  changeTime(token: string, startsAt: string): Promise<CustomerVisit>;
  /** C-10.2. the reason is optional inside the free window and needed after it */
  cancel(token: string, why: CancelWhy | null): Promise<CustomerVisit>;
  /** C-12.1 */
  confirmJob(token: string): Promise<CustomerVisit>;
  /** C-12.2 */
  reportIssue(token: string, issue: { reasons: IssueReason[]; note: string }): Promise<CustomerVisit>;
  /** C-14.1. 'not-found' when the service or person isn't bookable any more */
  getRebook(token: string): Promise<RebookOffer>;
  /** C-14.1 Book it: no code, the link already says who they are. 'conflict' when the time was just taken */
  rebook(token: string, startsAt: string): Promise<RebookResult>;
  /** X-05.1. glyfa's defaults until they choose: WhatsApp, reminders on, no offers */
  /** C-14.0 Booked here before?: 'not-found' when the number never booked there */
  findReturning(slug: string, phone: string): Promise<ReturningCheck>;
  resendReturning(check: ReturningCheck, channel: CodeChannel): Promise<ReturningCheck>;
  /** C-14.0b. the right code opens C-14.1 with their last visit */
  verifyReturning(check: ReturningCheck, code: string): Promise<ReturningResult>;
  getContactPrefs(token: string): Promise<ContactPrefs>;
  saveContactPrefs(token: string, prefs: ContactPrefs): Promise<ContactPrefs>;
}

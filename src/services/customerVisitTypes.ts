// the customer's own booking, opened from the link in their WhatsApp message (C-10, C-12). no sign-in:
// the link's token is the key. money is whole naira, times are ISO 8601 (UTC)

import type { BookingBusiness, ConfirmedBooking } from './customerBookingTypes';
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

export type CancelWhy = 'cant-make-it' | 'found-another' | 'other';

export interface CustomerVisitApi {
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
  rebook(token: string, startsAt: string): Promise<ConfirmedBooking>;
  /** X-05.1. glyfa's defaults until they choose: WhatsApp, reminders on, no offers */
  getContactPrefs(token: string): Promise<ContactPrefs>;
  saveContactPrefs(token: string, prefs: ContactPrefs): Promise<ContactPrefs>;
}

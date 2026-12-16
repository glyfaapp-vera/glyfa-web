// TODO(backend): GB0-169. nothing in Swagger yet, these are the shapes M-35 needs

import type { Page } from '@/lib/paging';
import type { CalendarBooking, TeamPerson, WeeklyHours } from './availabilityTypes';
import type { BookingToSort, Decision } from './teamHoursTypes';

/** one person as the owner sees them (M-35.2) */
export interface StaffProfile extends TeamPerson {
  /** E.164 */
  phone: string;
  services: string[];
  weekly: WeeklyHours;
  upcomingBookings: number;
  pastVisits: number;
  phonesSignedIn: number;
}

/** removing someone also allows cancelling a visit */
export type RemovalDecision = Decision | { kind: 'cancel' };
export type RemovalDecisions = Record<string, RemovalDecision>;

export interface RemovalOutcome {
  customerFirstName: string;
  kind: RemovalDecision['kind'];
  /** set for 'give' */
  takenBy: TeamPerson | null;
}

/** removing takes up to a minute and carries on without the page */
export interface Removal {
  memberId: string;
  name: string;
  outcomes: RemovalOutcome[];
  bookingsSorted: boolean;
  customersTold: boolean;
  phones: number;
  /** ISO 8601, the latest their access can end */
  endsBy: string;
  /** ISO 8601, null until it's done */
  removedAt: string | null;
  pastVisits: number;
}

export interface PastVisit {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  customerFirstName: string;
  service: string;
}

/** stays with the business after someone leaves (M-35.9) */
export interface PastWork {
  name: string;
  visits: number;
  customers: number;
  mostBooked: string | null;
  /** newest first */
  page: Page<PastVisit>;
}

/** owner only, staff get forbidden */
export interface RemoveStaffApi {
  /** everyone, the owner first */
  listProfiles(): Promise<StaffProfile[]>;
  /** upcoming bookings that need a decision, soonest first */
  getBookingsToSort(memberId: string): Promise<BookingToSort[]>;
  /** refused as a whole when a booking has no decision or its taker is no longer free */
  removeStaff(memberId: string, decisions: RemovalDecisions): Promise<Removal>;
  /** how far the removal is */
  getRemoval(memberId: string): Promise<Removal>;
  getPastWork(memberId: string, input: { page: number }): Promise<PastWork>;
  /** every visit, for the download */
  getAllPastVisits(memberId: string): Promise<PastVisit[]>;
}

export type { BookingToSort, CalendarBooking };

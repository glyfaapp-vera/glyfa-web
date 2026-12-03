// shared by mock and real, both implement AvailabilityApi so tsc catches drift
//
// M-16 working hours and days off (GB0-132). Times are wall-clock "HH:MM" in the business's time
// zone and dates are "YYYY-MM-DD". The server decides what customers are offered; the app shows it
// and checks for clashes with existing bookings before anything is saved.

import type { Weekday } from './businessTypes';
import type { BookingStatus } from './homeTypes';

export interface WorkDay {
  open: boolean;
  /** "09:00" */
  start: string;
  /** "18:00" */
  end: string;
}

export type WeeklyHours = Record<Weekday, WorkDay>;

/** a break repeats on the weekdays listed, inside working hours. never offered to customers */
export interface Break {
  id: string;
  /** e.g. "Lunch" */
  label: string;
  start: string;
  end: string;
  days: Weekday[];
}

export type DayOffReason = 'leave' | 'sick' | 'training' | 'other';

/** whole days, inclusive. the reason stays inside the team */
export interface DayOff {
  id: string;
  from: string;
  to: string;
  reason: DayOffReason;
}

export interface TeamPerson {
  id: string;
  name: string;
  role: 'owner' | 'staff';
}

export interface Availability {
  memberId: string;
  weekly: WeeklyHours;
  breaks: Break[];
  daysOff: DayOff[];
}

export interface CalendarBooking {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  /** ISO 8601 */
  endsAt: string;
  service: string;
  /** first name only, per the permissions matrix */
  customerFirstName: string;
  status: BookingStatus;
  staffId: string;
  staffName: string;
}

/** owner: weekly hours and breaks. staff: only their own breaks and days off */
export type AvailabilityChange =
  | { kind: 'weekly'; weekly: WeeklyHours; breaks: Break[] }
  | { kind: 'breaks'; breaks: Break[] }
  | { kind: 'days-off'; from: string; to: string; reason: DayOffReason };

/** what happens to bookings the change clashes with */
export type ClashChoice = 'ask-to-rebook' | 'keep';

export interface AppliedChange {
  availability: Availability;
  /** first names of customers messaged to rebook. empty when the bookings were kept */
  rebookAsked: string[];
}

export interface AvailabilityApi {
  /** owner: everyone in the team. staff: only themselves */
  listPeople(): Promise<TeamPerson[]>;
  /** staff get 403 for anyone but themselves */
  getAvailability(memberId: string): Promise<Availability>;
  /** bookings between two dates, inclusive. memberId null means everyone (owner only) */
  getBookings(from: string, to: string, memberId: string | null): Promise<CalendarBooking[]>;
  /** upcoming bookings the change would leave outside working time. nothing is saved */
  checkChange(memberId: string, change: AvailabilityChange): Promise<CalendarBooking[]>;
  /** staff get 403 for someone else, and for weekly hours (the owner sets those) */
  applyChange(memberId: string, change: AvailabilityChange, onClash: ClashChoice): Promise<AppliedChange>;
  /** start times a customer could book on that date, as the booking page shows them */
  getOpenTimes(memberId: string, date: string): Promise<string[]>;
}

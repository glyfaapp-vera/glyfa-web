// times are wall-clock "HH:MM" in the business's time zone, dates are "YYYY-MM-DD"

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

/** repeats on the listed weekdays, never offered to customers */
export interface Break {
  id: string;
  label: string;
  start: string;
  end: string;
  days: Weekday[];
}

export type DayOffReason = 'leave' | 'sick' | 'training' | 'personal' | 'other';

/** whole days, inclusive. reason is never shown to customers */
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
  /** "Stylist" */
  title?: string;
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
  customerFirstName: string;
  status: BookingStatus;
  staffId: string;
  staffName: string;
  /** E.164, for the owner's visit sheet (M-14.2). left out where it isn't known */
  customerPhone?: string | null;
  /** how the visit was made. 'link' = the public booking link */
  bookedVia?: 'link' | 'team';
  /** naira already paid, 0 or left out when there's no deposit */
  depositPaid?: number;
}

/** M-15.5. the reason stays inside the team, customers just see no times */
export type BlockReason = 'leave' | 'sick' | 'training' | 'personal' | 'other';

/** time blocked by hand. never offered to customers */
export interface TimeBlock {
  id: string;
  staffId: string;
  /** ISO 8601 */
  startsAt: string;
  /** ISO 8601 */
  endsAt: string;
  reason: BlockReason;
}

export type BlockResult =
  | { status: 'blocked'; block: TimeBlock }
  /** blocks can't cover a booking: move or cancel it first */
  | { status: 'overlaps'; booking: CalendarBooking };

/** staff can only change their own breaks and days off */
export type AvailabilityChange =
  | { kind: 'weekly'; weekly: WeeklyHours; breaks: Break[] }
  | { kind: 'breaks'; breaks: Break[] }
  | { kind: 'days-off'; from: string; to: string; reason: DayOffReason };

/** what happens to bookings the change clashes with */
export type ClashChoice = 'ask-to-rebook' | 'keep';

export interface AppliedChange {
  availability: Availability;
  /** customers asked to rebook, empty when bookings were kept */
  rebookAsked: string[];
}

export interface AvailabilityApi {
  /** staff only get themselves */
  listPeople(): Promise<TeamPerson[]>;
  /** 403 for staff asking about someone else */
  getAvailability(memberId: string): Promise<Availability>;
  /** inclusive. null memberId = everyone, owner only */
  getBookings(from: string, to: string, memberId: string | null): Promise<CalendarBooking[]>;
  /** dry run, returns bookings the change would leave outside working time */
  checkChange(memberId: string, change: AvailabilityChange): Promise<CalendarBooking[]>;
  /** 403 for staff on someone else or on weekly hours */
  applyChange(memberId: string, change: AvailabilityChange, onClash: ClashChoice): Promise<AppliedChange>;
  /** bookable start times on that date */
  getOpenTimes(memberId: string, date: string): Promise<string[]>;
  /** inclusive. null memberId = everyone, owner only */
  getBlocks(from: string, to: string, memberId: string | null): Promise<TimeBlock[]>;
  /** owners for anyone, staff for themselves. 403 otherwise */
  blockTime(memberId: string, block: Omit<TimeBlock, 'id' | 'staffId'>): Promise<BlockResult>;
}

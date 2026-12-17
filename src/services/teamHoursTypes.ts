// the shapes M-34 needs. real/teamHoursReal.ts lists what the API doesn't have yet

import type { Break, CalendarBooking, TeamPerson, WeeklyHours } from './availabilityTypes';

export type TimeOffReason = 'leave' | 'sick' | 'training' | 'personal' | 'other';

export interface TimeOff {
  id: string;
  /** "YYYY-MM-DD", inclusive */
  from: string;
  to: string;
  /** "HH:MM", left out when it's all day */
  start?: string;
  end?: string;
  reason: TimeOffReason;
  /** waiting = the owner still has to sort a booking, so customers can still book it */
  status: 'blocked' | 'waiting';
}

export interface PersonHours extends TeamPerson {
  weekly: WeeklyHours;
  breaks: Break[];
  /** today and later, earliest first */
  timeOff: TimeOff[];
  /** the owner decides this for each person */
  canBlockOwnTime: boolean;
}

/** a booking a change would leave without its person, and who could take it */
export interface BookingToSort {
  booking: CalendarBooking;
  /** they do the service, they're working and they're free then */
  takers: TeamPerson[];
  /** nobody else does this service. false when someone does but isn't free */
  onlyThem: boolean;
}

/** a member's id, or asking the customer to pick a new time */
export type Decision = { kind: 'give'; memberId: string } | { kind: 'rebook' };
export type Decisions = Record<string, Decision>;

export interface HoursChange {
  weekly: WeeklyHours;
  breaks: Break[];
  canBlockOwnTime: boolean;
}

export interface SortedBooking {
  customerFirstName: string;
  /** null when they were asked to rebook */
  takenBy: TeamPerson | null;
}

export interface HoursSaved {
  person: PersonHours;
  sorted: SortedBooking[];
  /** bookings left outside the new hours, when the backend can't move them */
  keptOutside: number;
  /** for Undo */
  undoId: string;
}

export interface TimeOffDraft {
  date: string;
  start?: string;
  end?: string;
  reason: TimeOffReason;
}

export interface TimeOffRequest extends TimeOffDraft {
  id: string;
  person: TeamPerson;
  bookings: BookingToSort[];
}

export type BlockMyTimeResult = { status: 'blocked' } | { status: 'has-bookings'; bookings: CalendarBooking[] };

export interface TeamHoursApi {
  /** false = whole days only, so Add time off opens the days off screens */
  canBlockHours: boolean;
  /** owner only. the owner first */
  getTeamHours(): Promise<PersonHours[]>;
  getMyHours(): Promise<PersonHours>;
  /** owner only, dry run */
  checkHours(memberId: string, change: HoursChange): Promise<BookingToSort[]>;
  /** owner only. refused until every booking has a decision */
  saveHours(memberId: string, change: HoursChange, decisions: Decisions): Promise<HoursSaved>;
  undoHours(undoId: string): Promise<void>;
  /** their own calendar. nothing is saved when there are bookings */
  blockMyTime(draft: TimeOffDraft): Promise<BlockMyTimeResult>;
  /** hands it to the owner, for time off with bookings */
  requestTimeOff(draft: TimeOffDraft): Promise<void>;
  /** owner only */
  getRequests(): Promise<TimeOffRequest[]>;
  acceptRequest(id: string, decisions: Decisions): Promise<void>;
  declineRequest(id: string): Promise<void>;
}

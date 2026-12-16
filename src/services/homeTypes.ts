// the real client is a guess until the bookings endpoints exist

export type BookingStatus = 'confirmed' | 'pending' | 'cancelled';

/** what was marked on the day, when (ISO 8601) and by whom (a first name) */
export interface VisitMarks {
  arrivedAt: string | null;
  arrivedBy?: string;
  doneAt: string | null;
  doneBy?: string;
  noShowAt: string | null;
}

export interface HomeBooking {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  service: string;
  customerFirstName: string;
  status: BookingStatus;
  /** left out when nothing was marked */
  marks?: VisitMarks;
}

export interface SetupProgress {
  profileDone: number;
  profileTotal: number;
  servicesCount: number;
  payoutAdded: boolean;
}

export interface MonthSummary {
  jobsDone: number;
  repeatCustomers: number;
  /** vs last month */
  trend: 'up' | 'down' | 'same';
}

export type HomeSummary =
  | {
      role: 'owner';
      setup: SetupProgress;
      /** all staff */
      today: HomeBooking[];
      month: MonthSummary;
    }
  | {
      role: 'staff';
      /** upcoming, assigned to them only */
      myBookings: HomeBooking[];
    };

export interface HomeApi {
  getHome(): Promise<HomeSummary>;
}

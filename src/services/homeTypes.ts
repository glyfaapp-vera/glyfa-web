// shared by mock and real, both implement HomeApi so tsc catches drift
//
// Home and navigation. Bookings and monthly counts come from features that aren't built yet,
// so the real client is a proposal until those endpoints exist.

export type BookingStatus = 'confirmed' | 'pending' | 'cancelled';

export interface HomeBooking {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  service: string;
  /** first name only, per the permissions matrix */
  customerFirstName: string;
  status: BookingStatus;
}

export interface SetupProgress {
  /** business profile details set, out of profileTotal */
  profileDone: number;
  profileTotal: number;
  servicesCount: number;
  payoutAdded: boolean;
}

export interface MonthSummary {
  jobsDone: number;
  repeatCustomers: number;
  /** jobs compared with last month */
  trend: 'up' | 'down' | 'same';
}

export type HomeSummary =
  | {
      role: 'owner';
      setup: SetupProgress;
      /** today's bookings, all staff */
      today: HomeBooking[];
      month: MonthSummary;
    }
  | {
      role: 'staff';
      /** upcoming bookings assigned to this staff member only */
      myBookings: HomeBooking[];
    };

export interface HomeApi {
  getHome(): Promise<HomeSummary>;
}

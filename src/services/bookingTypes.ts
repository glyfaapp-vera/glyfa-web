// just the slice the roles screens need, bookings aren't built yet

import type { BookingStatus } from './homeTypes';

export interface BookingDetail {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  service: string;
  customerFirstName: string;
  status: BookingStatus;
  /** E.164. null when hidden from staff, the server never sends it */
  customerPhone: string | null;
  phonesShownToStaff: boolean;
}

export type BookingMark = 'arrived' | 'done' | 'no-show';

export interface BookingApi {
  /** 'forbidden' for staff on someone else's booking */
  getBooking(id: string): Promise<BookingDetail>;
  markBooking(id: string, mark: BookingMark): Promise<void>;
}

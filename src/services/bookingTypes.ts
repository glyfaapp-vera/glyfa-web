// one booking's details (M-45 staff booking screen). bookings themselves aren't built yet, so
// this is the slice the roles screens need

import type { BookingStatus } from './homeTypes';

export interface BookingDetail {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  service: string;
  customerFirstName: string;
  status: BookingStatus;
  /**
   * the customer's number, E.164. null when the owner keeps numbers from staff; the server
   * leaves it out entirely so it never reaches the browser
   */
  customerPhone: string | null;
  /** staff only: whether the owner shows numbers to staff */
  phonesShownToStaff: boolean;
}

export type BookingMark = 'arrived' | 'done' | 'no-show';

export interface BookingApi {
  /** throws AuthApiError 'forbidden' for someone else's booking (staff), 'not-found' when it doesn't exist */
  getBooking(id: string): Promise<BookingDetail>;
  markBooking(id: string, mark: BookingMark): Promise<void>;
}

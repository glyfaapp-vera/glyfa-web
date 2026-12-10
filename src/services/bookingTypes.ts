// the slices the roles screens and slot blocking need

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

/** M-15.6. every hold, payment, retry and receipt, logged once */
export type BookingEvent =
  | { kind: 'held'; at: string; minutes: number }
  | { kind: 'paid'; at: string; amount: number }
  /** the same payment request again, matched to the first and not charged */
  | { kind: 'repeat-ignored'; at: string }
  | { kind: 'confirmed'; at: string; receipt: string };

export interface BookingActivity {
  id: string;
  customerFirstName: string;
  service: string;
  staffName: string;
  /** ISO 8601 */
  startsAt: string;
  /** ISO 8601 */
  endsAt: string;
  /** oldest first */
  events: BookingEvent[];
}

export interface BookingApi {
  /** 'forbidden' for staff on someone else's booking */
  getBooking(id: string): Promise<BookingDetail>;
  markBooking(id: string, mark: BookingMark): Promise<void>;
  /** owner only */
  getActivity(id: string): Promise<BookingActivity>;
}

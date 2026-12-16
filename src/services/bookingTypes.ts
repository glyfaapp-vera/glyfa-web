// the slices the roles screens and slot blocking need

import type { HomeBooking } from './homeTypes';

export interface BookingDetail extends HomeBooking {
  /** ISO 8601 */
  endsAt: string;
  staffName: string;
  /** assigned to whoever is asking */
  mine: boolean;
  /** E.164. null when hidden from staff, the server never sends it */
  customerPhone: string | null;
  phonesShownToStaff: boolean;
}

export type BookingMark = 'arrived' | 'done' | 'no-show';

/** M-33.6. staff can't change a booking themselves, they ask the owner */
export type ChangeKind = 'move' | 'give' | 'cancel';

export interface ChangeRequest {
  bookingId: string;
  change: ChangeKind;
  note: string;
}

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
  /** on the day only. done needs arrived first, no-show opens 15 minutes after the start. 'conflict' otherwise */
  markBooking(id: string, mark: BookingMark): Promise<BookingDetail>;
  /** takes back the latest mark */
  undoMark(id: string): Promise<BookingDetail>;
  /** staff only, for their own bookings */
  requestChange(request: ChangeRequest): Promise<void>;
  /** owner only */
  getActivity(id: string): Promise<BookingActivity>;
}

// the customer's booking page (M-15.1–15.3b). no sign-in: every call is anonymous and
// keyed by the business's booking-link slug. money is whole naira

export interface BookingPageService {
  id: string;
  name: string;
  minutes: number;
  price: number;
  /** due now to hold the booking, 0 when there's no deposit */
  deposit: number;
  /** they can book without paying it */
  depositOptional?: boolean;
}

export interface BookingPage {
  business: { name: string; area: string };
  service: BookingPageService;
  staff: { id: string; name: string };
}

/** a start time someone could book, maybe with a different staff member */
export interface SlotOffer {
  staffId: string;
  staffName: string;
  /** ISO 8601 */
  startsAt: string;
}

/** the slot is kept for this customer for 10 minutes while they pay */
export interface SlotHold {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  /** ISO 8601 */
  endsAt: string;
  /** ISO 8601 */
  expiresAt: string;
  staff: { id: string; name: string };
  service: BookingPageService;
}

export interface ConfirmedBooking {
  id: string;
  /** "GLY-2041" */
  receipt: string;
  /** ISO 8601 */
  startsAt: string;
  /** ISO 8601 */
  endsAt: string;
  staffName: string;
  serviceName: string;
  depositPaid: number;
}

export type HoldResult =
  | { status: 'held'; hold: SlotHold }
  /** someone else got there first. never charged */
  | { status: 'taken'; alternatives: SlotOffer[] };

export type PayResult =
  | { status: 'booked'; booking: ConfirmedBooking }
  /** the same request again (Pay tapped twice, a network retry): matched, not charged */
  | { status: 'already-paid'; booking: ConfirmedBooking }
  /** lost a same-moment race, or the hold ran out. the payment is not taken */
  | { status: 'taken'; alternatives: SlotOffer[] };

export interface PublicBookingApi {
  /** 'not-found' for an unknown link, service or staff member */
  getBookingPage(slug: string, serviceId: string, staffId: string): Promise<BookingPage>;
  /** inclusive. dates with at least one time that fits the whole service */
  getOpenDays(slug: string, serviceId: string, staffId: string, from: string, to: string): Promise<string[]>;
  /** ISO start times on that date that fit the whole service */
  getTimes(slug: string, serviceId: string, staffId: string, date: string): Promise<string[]>;
  holdSlot(slug: string, request: { serviceId: string; staffId: string; startsAt: string }): Promise<HoldResult>;
  /** "Change time": frees the slot straight away. ignores holds that are gone */
  releaseHold(slug: string, holdId: string): Promise<void>;
  /** requestId is made once per hold so a repeat is matched to the first */
  payDeposit(slug: string, holdId: string, requestId: string): Promise<PayResult>;
  /** books with nothing paid. 'forbidden' when the service needs its deposit */
  bookWithoutDeposit(slug: string, holdId: string, requestId: string): Promise<PayResult>;
}

// the customer's booking flow (C-01 to C-07). no sign-in: everything is keyed by the business's
// link, and the phone is checked with a code before anything is saved. money is whole naira,
// times are ISO 8601 (UTC), dates are "YYYY-MM-DD"

export interface BookingBusiness {
  slug: string;
  name: string;
  logoUrl: string | null;
  /** "Hair salon" */
  trade: string | null;
  /** "Lagos" */
  area: string | null;
  verified: boolean;
  /** 24h "HH:MM" in the business's time. null = closed today */
  today: { opens: string; closes: string } | null;
}

export type DepositNeed = 'none' | 'required' | 'optional';

export interface BookableService {
  id: string;
  name: string;
  /** one line per thing that's included, or a short paragraph */
  description: string | null;
  imageUrl: string | null;
  price: number;
  minutes: number;
  deposit: { need: DepositNeed; /** naira, 0 when there's none */ amount: number };
}

/** someone who does the chosen service */
export interface Provider {
  id: string;
  name: string;
  role: 'owner' | 'staff';
  photoUrl: string | null;
  /** soonest start that fits the service, null when nothing in the next 90 days */
  nextFreeAt: string | null;
}

export type DayStatus = 'available' | 'full' | 'closed';

export interface BookingDay {
  date: string;
  status: DayStatus;
  /** for a full day: the next start that's free, within 90 days */
  nextFreeAt: string | null;
}

export interface OpenTime {
  startsAt: string;
  /** taken starts are still listed, greyed out */
  available: boolean;
}

export interface DayTimes {
  status: DayStatus;
  times: OpenTime[];
}

export interface BookingRequest {
  serviceId: string;
  /** null = anyone available */
  memberId: string | null;
  startsAt: string;
  name: string;
  /** E.164 */
  phone: string;
  note: string;
  reminders: boolean;
}

export type CodeChannel = 'whatsapp' | 'sms';

/** the time held while the customer confirms their phone */
export interface BookingAttempt {
  id: string;
  /** sent back with every step of this attempt */
  token: string;
  /** when the held time is let go */
  expiresAt: string;
  /** epoch ms when the code can be sent again */
  resendAt: number;
  channel: CodeChannel;
  /** the business's link, for Paystack's return address. missing on attempts saved before it was kept */
  slug?: string;
  /** who's booking, for their own pages after. missing on attempts saved before it was kept */
  customerName?: string;
}

export interface ConfirmedBooking {
  /** "GLY-4821" */
  code: string;
  startsAt: string;
  endsAt: string;
  serviceName: string;
  /** who it's with: for "anyone available" the backend picks */
  memberId: string | null;
  /** empty when the backend only sends the id */
  memberName: string;
  price: number;
  /** naira already paid, 0 when nothing was */
  depositPaid: number;
  /** street address when the business shares one */
  address: string | null;
  /** the key to the customer's own booking page (/visit/:token). null until the backend sends one */
  visitToken: string | null;
}

/** what the customer does next, after the code or any later step */
export type NextStep =
  | { kind: 'booked'; booking: ConfirmedBooking }
  /** the time went while they were checking. closest free starts with the same person */
  | { kind: 'select-time'; alternatives: string[]; memberName: string | null }
  /** the deposit to pay, or skip when it's optional */
  | { kind: 'deposit-choice'; amount: number }
  /** paying needs an email for the receipt (none came with the details) */
  | { kind: 'email-required'; amount: number }
  /** off to the payment page */
  | { kind: 'payment-required'; checkoutUrl: string; amount: number };

/** how the customer pays the deposit on Paystack's page */
export type PayChannel = 'card' | 'transfer' | 'ussd';

export type VerifyResult =
  | { status: 'ok'; next: NextStep }
  | { status: 'wrong'; triesLeft: number | null }
  /** the 15 minutes ran out: start again */
  | { status: 'expired' };

/** 'review': the money came in but the booking needs the business to sort it out (a time gone by, a clash) */
export type PaymentStatus = 'paid' | 'review' | 'pending' | 'failed';

export interface CustomerBookingApi {
  /** 'not-found' for an unknown link */
  getBusiness(slug: string): Promise<BookingBusiness>;
  listServices(slug: string): Promise<BookableService[]>;
  /** the owner and staff who do the service */
  listProviders(slug: string, serviceId: string): Promise<Provider[]>;
  /** up to 31 days, inclusive */
  getDays(slug: string, serviceId: string, memberId: string | null, from: string, to: string): Promise<BookingDay[]>;
  /** 30-minute starts on that date */
  getTimes(slug: string, serviceId: string, memberId: string | null, date: string): Promise<DayTimes>;
  /** holds the time and sends a code. the same key and request again is a safe retry */
  startAttempt(slug: string, request: BookingRequest, key: string): Promise<BookingAttempt>;
  /** the cooldown doesn't add time to the hold */
  resendCode(attempt: BookingAttempt, channel: CodeChannel): Promise<{ channel: CodeChannel; resendAt: number }>;
  verifyCode(attempt: BookingAttempt, code: string): Promise<VerifyResult>;
  /** another time after the first was taken, maybe with someone else */
  chooseTime(attempt: BookingAttempt, startsAt: string, memberId: string | null): Promise<NextStep>;
  /** channel goes with paying, null when skipping */
  chooseDeposit(attempt: BookingAttempt, pay: boolean, email: string | null, channel: PayChannel | null): Promise<NextStep>;
  /** where things stand after a reload or a dropped connection */
  resume(attempt: BookingAttempt): Promise<NextStep>;
  /** after coming back from the payment page */
  checkPayment(reference: string): Promise<PaymentStatus>;
}

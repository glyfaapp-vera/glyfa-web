import { createContext, useContext } from 'react';
import type { BookableService, BookingAttempt, BookingBusiness, BookingRequest, ConfirmedBooking, NextStep, PayChannel } from '@/services/customerBookingTypes';
import type { DayPart, WaitlistCheck } from '@/services/waitlistTypes';

/** 'again' is C-14.0 Booked here before?, off the services step. 'waitlist' and 'waitlist-code' are M-21.1a and M-21.1b */
export type BookingStep = 'services' | 'who' | 'time' | 'details' | 'review' | 'code' | 'deposit' | 'paid' | 'booked' | 'again' | 'waitlist' | 'waitlist-code';

export const BOOKING_STEPS: readonly BookingStep[] = ['services', 'who', 'time', 'details', 'review', 'code', 'deposit', 'paid', 'booked', 'again', 'waitlist', 'waitlist-code'];

/** what M-21.1 asked for, while the number is checked */
export interface WaitlistChoice {
  date: string;
  /** empty = any time */
  parts: DayPart[];
  /** null = anyone */
  memberId: string | null;
  nextDayToo: boolean;
}

/** kept per tab, so a refresh or the payment page's return picks up where it was */
export interface BookingDraft {
  /** a draft from another business's link doesn't carry over */
  slug: string;
  serviceId: string | null;
  /** null = anyone available */
  memberId: string | null;
  date: string | null;
  startsAt: string | null;
  name: string;
  /** as typed, "806 221 7730" */
  phone: string;
  /** optional on the details step, for the deposit receipt */
  email: string;
  note: string;
  reminders: boolean;
  /** C.8a's pick. the backend doesn't take it yet: Paystack's page offers every way */
  payWith: PayMethod;
  /** the time being held while the phone is checked */
  attempt: BookingAttempt | null;
  /** made once per request, so a repeat is matched to the first */
  attemptKey: string | null;
  /** what the attempt was started with */
  sent: BookingRequest | null;
  /** waiting on the customer: a deposit, or another time */
  next: NextStep | null;
  booking: ConfirmedBooking | null;
  /** picking from all times after one was taken: changes the held attempt, doesn't start another */
  rechoosing: boolean;
  /** joining a full day's waitlist instead of booking (M-21.1) */
  waitlist: WaitlistChoice | null;
  /** the code sent to check their number for it */
  waitlistCheck: WaitlistCheck | null;
}

export type PayMethod = PayChannel;

export const DRAFT_KEY = 'glyfa.customerBooking';

export const emptyDraft = (slug: string): BookingDraft => ({
  slug,
  serviceId: null,
  memberId: null,
  date: null,
  startsAt: null,
  name: '',
  phone: '',
  email: '',
  note: '',
  reminders: true,
  payWith: 'card',
  attempt: null,
  attemptKey: null,
  sent: null,
  next: null,
  booking: null,
  rechoosing: false,
  waitlist: null,
  waitlistCheck: null,
});

export interface BookingContextValue {
  business: BookingBusiness;
  services: BookableService[];
  draft: BookingDraft;
  update: (change: Partial<BookingDraft>) => void;
  /** pushes the step; replace for one-way moves so Back skips them */
  go: (step: BookingStep, options?: { replace?: boolean }) => void;
  isDesktop: boolean;
}

export const BookingContext = createContext<BookingContextValue | null>(null);

export function useBooking(): BookingContextValue {
  const value = useContext(BookingContext);
  if (!value) throw new Error('useBooking needs the booking flow around it');
  return value;
}

/** the chosen service, if it's still offered */
export function useChosenService(): BookableService | null {
  const { services, draft } = useBooking();
  return services.find((service) => service.id === draft.serviceId) ?? null;
}

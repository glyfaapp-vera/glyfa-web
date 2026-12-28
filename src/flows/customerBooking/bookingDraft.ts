import { createContext, useContext } from 'react';
import type { BookableService, BookingAttempt, BookingBusiness, BookingRequest, ConfirmedBooking, NextStep } from '@/services/customerBookingTypes';

export type BookingStep = 'services' | 'who' | 'time' | 'details' | 'review' | 'code' | 'deposit' | 'paid' | 'booked';

export const BOOKING_STEPS: readonly BookingStep[] = ['services', 'who', 'time', 'details', 'review', 'code', 'deposit', 'paid', 'booked'];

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
  note: string;
  reminders: boolean;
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
}

export const DRAFT_KEY = 'glyfa.customerBooking';

export const emptyDraft = (slug: string): BookingDraft => ({
  slug,
  serviceId: null,
  memberId: null,
  date: null,
  startsAt: null,
  name: '',
  phone: '',
  note: '',
  reminders: true,
  attempt: null,
  attemptKey: null,
  sent: null,
  next: null,
  booking: null,
  rechoosing: false,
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

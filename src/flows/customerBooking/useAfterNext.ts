import { useCallback } from 'react';
import type { NextStep } from '@/services/customerBookingTypes';
import { useBooking } from './bookingDraft';

/** where the backend's next step takes the customer. every move is one-way, so Back skips it */
export function useAfterNext() {
  const { update, go, isDesktop } = useBooking();
  return useCallback(
    (step: NextStep) => {
      switch (step.kind) {
        case 'booked':
          update({ booking: step.booking, next: null, rechoosing: false });
          go('booked', { replace: true });
          return;
        case 'select-time':
          // C.10: the sheet opens over the booking they were checking
          update({ next: step });
          go(isDesktop ? 'details' : 'review', { replace: true });
          return;
        case 'deposit-choice':
        case 'email-required':
          update({ next: step });
          go('deposit', { replace: true });
          return;
        case 'payment-required':
          update({ next: step });
          window.location.assign(step.checkoutUrl);
          return;
      }
    },
    [update, go, isDesktop],
  );
}

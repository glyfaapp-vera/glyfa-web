import { useCallback, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookingRequest } from '@/services/customerBookingTypes';
import { useBooking } from './bookingDraft';
import { checkDetails } from './bookingRules';

const same = (a: BookingRequest | null, b: BookingRequest) => a !== null && JSON.stringify(a) === JSON.stringify(b);

/** holds the time and sends the code. tapping again with nothing changed is matched to the first */
export function useStartAttempt() {
  const { business, draft, update, go } = useBooking();
  const toast = useToast();
  const [starting, setStarting] = useState(false);

  const start = useCallback(async () => {
    const { e164 } = checkDetails(draft.name, draft.phone);
    if (!draft.serviceId || !draft.startsAt || !e164) return false;
    const request: BookingRequest = {
      serviceId: draft.serviceId,
      memberId: draft.memberId,
      startsAt: draft.startsAt,
      name: draft.name.trim(),
      phone: e164,
      note: draft.note.trim(),
      reminders: draft.reminders,
    };
    // the same request again (a double tap, a retry) keeps its key; a changed one gets a new key
    const key = same(draft.sent, request) && draft.attemptKey ? draft.attemptKey : crypto.randomUUID();
    setStarting(true);
    try {
      const attempt = await customerBookingApi.startAttempt(business.slug, request, key);
      update({ attempt, attemptKey: key, sent: request, next: null, booking: null, rechoosing: false });
      go('code');
      return true;
    } catch (error) {
      toast({ tone: 'error', title: copy.review.startFailed, description: requestErrorMessage(error) });
      return false;
    } finally {
      setStarting(false);
    }
  }, [business.slug, draft, update, go, toast]);

  return { start, starting };
}

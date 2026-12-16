import { useState } from 'react';
import { useAppData } from '@/components/app/AppShell';
import { useToast } from '@/components/ui/Toast';
import { staffBookingCopy } from '@/data/staffBookingCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { bookingApi, type BookingDetail, type BookingMark } from '@/services/bookingApi';
import { formatShortTime } from '../calendar/calendarRules';

const copy = staffBookingCopy.marked;

/** what to say after a mark. `ownerName` null = the owner marked it */
export function markedText({ customerFirstName, service, marks }: BookingDetail, ownerName: string | null): string {
  if (marks?.noShowAt) return copy.noShow(customerFirstName, formatShortTime(marks.noShowAt));
  if (marks?.doneAt) return ownerName ? copy.done(customerFirstName, service, ownerName) : copy.doneByOwner(customerFirstName, service);
  return marks?.arrivedAt ? copy.arrived(customerFirstName, formatShortTime(marks.arrivedAt)) : '';
}

/** marks a visit and takes it back. Home's list is read again after each */
export function useMarking() {
  const toast = useToast();
  const { reload } = useAppData();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function run(id: string, change: () => Promise<BookingDetail>): Promise<BookingDetail | null> {
    setBusyId(id);
    try {
      const next = await change();
      await reload();
      return next;
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      return null;
    } finally {
      setBusyId(null);
    }
  }

  return {
    busyId,
    mark: (id: string, next: BookingMark) => run(id, () => bookingApi.markBooking(id, next)),
    undo: (id: string) => run(id, () => bookingApi.undoMark(id)),
  };
}

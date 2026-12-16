// what the mock backend keeps for slot blocking (M-15): holds, hand-made blocks, payment
// requests already seen, and each booking's activity. shared by the calendar and the
// customer booking page. resets on reload, like the calendar's bookings

import { HOLD_MINUTES, holdActive, type BusySpan } from '@/lib/slots';
import type { TimeBlock } from '../availabilityTypes';
import type { BookingEvent } from '../bookingTypes';
import type { SlotHold } from '../publicBookingTypes';

export const ledger = {
  holds: [] as SlotHold[],
  blocks: [] as TimeBlock[],
  /** payment requestId -> booking id, so a repeat finds the first */
  payments: new Map<string, string>(),
  /** hold id -> booking id once paid */
  paidHolds: new Map<string, string>(),
  activity: new Map<string, BookingEvent[]>(),
  nextReceipt: 2041,
  /** receipts for the made-up histories, below the new ones */
  nextSeedReceipt: 1980,
};

/** holds still running, plus every block */
export function ledgerBusy(now: Date = new Date(), exceptHoldId?: string): BusySpan[] {
  return [
    ...ledger.holds.filter((hold) => hold.id !== exceptHoldId && !ledger.paidHolds.has(hold.id) && holdActive(hold, now)),
    ...ledger.blocks,
  ].map((item) => ({ staffId: 'staff' in item ? item.staff.id : item.staffId, startsAt: item.startsAt, endsAt: item.endsAt }));
}

export function logEvent(bookingId: string, event: BookingEvent) {
  ledger.activity.set(bookingId, [...(ledger.activity.get(bookingId) ?? []), event]);
}

/** a made-up history for bookings from before the mock started. with `repeat`, the
 * M-15.6 story: held, paid, paid again, confirmed */
export function seedActivity(bookingId: string, startsAt: string, deposit: number, repeat: boolean) {
  if (ledger.activity.has(bookingId)) return;
  // booked online a couple of days before
  const at = (seconds: number) => {
    const date = new Date(startsAt);
    date.setDate(date.getDate() - 2);
    date.setHours(14, 1, 58 + seconds, 0);
    return date.toISOString();
  };
  ledger.activity.set(bookingId, [
    { kind: 'held', at: at(0), minutes: HOLD_MINUTES },
    ...(deposit > 0 ? [{ kind: 'paid' as const, at: at(13), amount: deposit }] : []),
    { kind: 'confirmed', at: at(13), receipt: `GLY-${ledger.nextSeedReceipt++}` },
    ...(repeat ? [{ kind: 'repeat-ignored' as const, at: at(15) }] : []),
  ]);
}

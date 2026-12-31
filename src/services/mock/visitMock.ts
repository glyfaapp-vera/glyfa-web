// the owner's side of a visit (M-18, M-19) on the calendar's mock bookings, so a move, cancel or
// next visit shows in the calendar too. b1 (Ada, today 10am) has started; p1 (Ada, yesterday) is
// done; c1 (Tola) was offered 26 hours ago and is waiting, reminded this morning

import { dateKey, openTimes, addDays } from '@/lib/availability';
import { isoAt } from '@/lib/slots';
import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import type { VisitMarks } from '../homeTypes';
import type { CancelReason, FreeDay, MoveRequest, OwnerVisit, VisitApi, VisitCustomer, Waiting } from '../visitTypes';
import { MOCK_CALENDAR_BOOKINGS, MOCK_PEOPLE, mockAvailabilityOf, mockBusyAsBookings } from './availabilityMock';
import { mockBusinessControls } from './businessMock';
import { mockPriceOf } from './jobMock';
import { jobOf } from './jobStore';
import { marksOf, setMarks } from './visitStore';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const HOUR = 3_600_000;

/** the calendar only knows first names; these are the saved customers behind them */
const CUSTOMERS: Record<string, Omit<VisitCustomer, 'phone'>> = {
  Ada: { id: 'c1', name: 'Ada Okafor', visits: 12, missed: 0, usualGapDays: 42 },
  Tola: { id: 'c2', name: 'Tola Bello', visits: 3, missed: 0, usualGapDays: 35 },
  Kemi: { id: 'c10', name: 'Kemi Adebayo', visits: 4, missed: 1, usualGapDays: 42 },
  Funke: { id: 'c3', name: 'Funke Adeyemi', visits: 6, missed: 0, usualGapDays: 35 },
};

const moves = new Map<string, MoveRequest>();
const waiting = new Map<string, Waiting>([
  ['c1', { sentAt: new Date(Date.now() - 26 * HOUR).toISOString(), remindedAt: (() => { const d = new Date(); d.setHours(8, 0, 0, 0); return d.toISOString(); })(), freesAt: new Date(Date.now() + 22 * HOUR).toISOString() }],
]);
const cancelled = new Map<string, { reason: CancelReason; at: string }>();
/** marks the mock starts with; staff marks from the visit store win */
const seededMarks: Record<string, (visit: CalendarBooking) => VisitMarks> = {
  p1: (visit) => ({ arrivedAt: visit.startsAt, doneAt: visit.endsAt, doneBy: visit.staffName, noShowAt: null }),
};

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

function find(id: string): CalendarBooking {
  const found = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === id);
  if (!found) throw new AuthApiError('not-found', 'Visit not found');
  return found;
}

function toVisit(booking: CalendarBooking): OwnerVisit {
  const known = CUSTOMERS[booking.customerFirstName];
  const marks = marksOf(booking) ?? seededMarks[booking.id]?.(booking) ?? null;
  return structuredClone({
    id: booking.id,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    service: booking.service,
    price: mockPriceOf(booking.service),
    minutes: Math.round((Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / 60_000),
    staffId: booking.staffId,
    staffName: booking.staffName,
    customer: { id: known?.id ?? null, name: known?.name ?? booking.customerFirstName, phone: booking.customerPhone ?? null, visits: known?.visits ?? null, missed: known?.missed ?? null, usualGapDays: known?.usualGapDays ?? null },
    bookedVia: booking.bookedVia ?? null,
    status: booking.status,
    marks,
    move: moves.get(booking.id) ?? null,
    waiting: booking.status === 'pending' ? (waiting.get(booking.id) ?? null) : null,
    cancelled: cancelled.get(booking.id) ?? null,
    job: jobOf(booking),
  });
}

/** starts on a day that fit the whole service, with this person or anyone */
function freeOn(key: string, staffId: string | null, minutes: number, exceptId?: string): string[] {
  const now = new Date();
  const busy = mockBusyAsBookings(now).filter((item) => item.id !== exceptId && item.status !== 'cancelled');
  const people = staffId ? MOCK_PEOPLE.filter((person) => person.id === staffId) : MOCK_PEOPLE;
  const times = new Set<string>();
  for (const person of people) {
    const availability = mockAvailabilityOf(person.id);
    if (!availability) continue;
    const own = busy.filter((item) => item.staffId === person.id);
    openTimes(availability, own, key, now, 30, minutes).forEach((time) => times.add(time));
  }
  return [...times].sort().map((time) => isoAt(key, time));
}

/** someone free at that time, for an "anyone" next visit */
function whoIsFree(startsAt: string, minutes: number): string | undefined {
  const key = dateKey(new Date(startsAt));
  return MOCK_PEOPLE.find((person) => freeOn(key, person.id, minutes).includes(startsAt))?.id;
}

function startedYet(booking: CalendarBooking) {
  if (Date.now() < Date.parse(booking.startsAt)) throw new AuthApiError('conflict', 'The visit hasn’t started yet');
}

export const mockVisitApi: VisitApi = {
  support: { manage: true, messages: true },
  async getVisit(id) {
    await wait(300);
    ownerOnly();
    return toVisit(find(id));
  },

  async freeTimes({ staffId, minutes, from, to, exceptVisitId }) {
    await wait(300);
    ownerOnly();
    const days: FreeDay[] = [];
    for (let key = from; key <= to; key = addDays(key, 1)) {
      const times = freeOn(key, staffId, minutes, exceptVisitId);
      if (times.length) days.push({ date: key, times });
    }
    return days;
  },

  async proposeMove(id, startsAt) {
    await wait(500);
    ownerOnly();
    const booking = find(id);
    const minutes = Date.parse(booking.endsAt) - Date.parse(booking.startsAt);
    moves.set(id, { startsAt, endsAt: new Date(Date.parse(startsAt) + minutes).toISOString(), sentAt: new Date().toISOString(), remindedAt: null });
    return toVisit(booking);
  },

  async remindMove(id) {
    await wait(400);
    ownerOnly();
    const move = moves.get(id);
    if (!move) throw new AuthApiError('conflict', 'Nothing to remind about');
    if (move.remindedAt) throw new AuthApiError('too-many', 'They were already reminded once');
    moves.set(id, { ...move, remindedAt: new Date().toISOString() });
    return toVisit(find(id));
  },

  async withdrawMove(id) {
    await wait(400);
    ownerOnly();
    moves.delete(id);
    return toVisit(find(id));
  },

  async cancelVisit(id, reason) {
    await wait(500);
    ownerOnly();
    const booking = find(id);
    booking.status = 'cancelled';
    moves.delete(id);
    cancelled.set(id, { reason, at: new Date().toISOString() });
    return toVisit(booking);
  },

  async markCame(id) {
    await wait(400);
    ownerOnly();
    const booking = find(id);
    startedYet(booking);
    setMarks(booking, { arrivedAt: new Date().toISOString(), arrivedBy: 'Ngozi', doneAt: null, noShowAt: null });
    return toVisit(booking);
  },

  async markNoShow(id) {
    await wait(400);
    ownerOnly();
    const booking = find(id);
    startedYet(booking);
    setMarks(booking, { arrivedAt: null, doneAt: null, noShowAt: new Date().toISOString() });
    return toVisit(booking);
  },

  async offerNext(id, { service, staffId, startsAt }) {
    await wait(600);
    ownerOnly();
    const from = find(id);
    const minutes = Math.round((Date.parse(from.endsAt) - Date.parse(from.startsAt)) / 60_000);
    const who = staffId ?? whoIsFree(startsAt, minutes) ?? from.staffId;
    const person = MOCK_PEOPLE.find((item) => item.id === who);
    const next: CalendarBooking = {
      id: `n${Date.now()}`,
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + minutes * 60_000).toISOString(),
      service,
      customerFirstName: from.customerFirstName,
      status: 'pending',
      staffId: who,
      staffName: person?.name ?? from.staffName,
      customerPhone: from.customerPhone,
      bookedVia: 'team',
    };
    MOCK_CALENDAR_BOOKINGS.push(next);
    const sentAt = new Date().toISOString();
    waiting.set(next.id, { sentAt, remindedAt: null, freesAt: new Date(Date.now() + 48 * HOUR).toISOString() });
    return toVisit(next);
  },

  async remindWaiting(id) {
    await wait(400);
    ownerOnly();
    const current = waiting.get(id);
    if (!current) throw new AuthApiError('conflict', 'This visit isn’t waiting');
    if (current.remindedAt) throw new AuthApiError('too-many', 'They were already reminded once');
    waiting.set(id, { ...current, remindedAt: new Date().toISOString() });
    return toVisit(find(id));
  },

  async freeWaiting(id) {
    await wait(400);
    ownerOnly();
    const booking = find(id);
    booking.status = 'cancelled';
    waiting.delete(id);
    return toVisit(booking);
  },
};


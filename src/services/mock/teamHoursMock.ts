// the same people, hours and bookings as the calendar mock. permissions and requests are kept in
// localStorage, so a request sent as staff is there after switching to the owner

import { applyChange, bookingFits, dateKey, findClashes, fromMinutes } from '@/lib/availability';
import { dateKeyOf, firstClash, isoAt } from '@/lib/slots';
import { AuthApiError } from '../authTypes';
import type { Availability, CalendarBooking, TeamPerson } from '../availabilityTypes';
import type { RemovalDecisions } from '../removeStaffTypes';
import type { BookingToSort, HoursChange, PersonHours, SortedBooking, TeamHoursApi, TimeOff, TimeOffDraft } from '../teamHoursTypes';
import { mayBlockOwnTime, MOCK_CALENDAR_BOOKINGS, MOCK_PEOPLE, mockAvailabilityOf, setMayBlockOwnTime, setMockAvailability } from './availabilityMock';
import { mockBusinessControls } from './businessMock';
import { mockServiceCatalog, mockStaffDoes } from './serviceMock';
import { ledger } from './slotLedger';
import { MOCK_SIGNED_IN_STAFF_ID, MOCK_STAFF_BOOKINGS } from './teamMock';

const REQUESTS_KEY = 'glyfa.mock.timeOffRequests';
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const newId = (prefix: string) => `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 6)}`;

interface StoredRequest extends TimeOffDraft {
  id: string;
  memberId: string;
}

function readRequests(): StoredRequest[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(REQUESTS_KEY) ?? '[]') as StoredRequest[];
    return list.filter((item) => item.date >= dateKey(new Date()));
  } catch {
    return [];
  }
}

function writeRequests(list: StoredRequest[]) {
  try {
    window.localStorage.setItem(REQUESTS_KEY, JSON.stringify(list));
  } catch {
    // it just won't survive a reload
  }
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner changes hours');
}

/** who's signed in */
const me = () => (mockBusinessControls.getRole() === 'staff' ? MOCK_SIGNED_IN_STAFF_ID : 'm1');

function personOf(memberId: string): TeamPerson {
  const person = MOCK_PEOPLE.find((item) => item.id === memberId);
  if (!person) throw new AuthApiError('not-found', 'Team member not found');
  return person;
}

function hoursOf(memberId: string): Availability {
  const found = mockAvailabilityOf(memberId);
  if (!found) throw new AuthApiError('not-found', 'Team member not found');
  return found;
}

const clock = (iso: string) => {
  const date = new Date(iso);
  return fromMinutes(date.getHours() * 60 + date.getMinutes());
};

function personHours(memberId: string): PersonHours {
  const { weekly, breaks, daysOff } = hoursOf(memberId);
  const today = dateKey(new Date());
  const timeOff: TimeOff[] = [
    ...daysOff.map((item): TimeOff => ({ ...item, status: 'blocked' })),
    ...ledger.blocks
      .filter((block) => block.staffId === memberId)
      .map((block): TimeOff => ({ id: block.id, from: dateKeyOf(block.startsAt), to: dateKeyOf(block.startsAt), start: clock(block.startsAt), end: clock(block.endsAt), reason: block.reason, status: 'blocked' })),
    ...readRequests()
      .filter((item) => item.memberId === memberId)
      .map(({ id, date, start, end, reason }): TimeOff => ({ id, from: date, to: date, start, end, reason, status: 'waiting' })),
  ];
  return structuredClone({
    ...personOf(memberId),
    weekly,
    breaks,
    timeOff: timeOff.filter((item) => item.to >= today).sort((a, b) => `${a.from}${a.start ?? ''}`.localeCompare(`${b.from}${b.start ?? ''}`)),
    canBlockOwnTime: mayBlockOwnTime(memberId),
  });
}

function doesService(memberId: string, name: string): boolean {
  const service = mockServiceCatalog().find((item) => item.name === name);
  return !service || mockStaffDoes(memberId, service.id);
}

export function toSort(booking: CalendarBooking): BookingToSort {
  const busy = [...MOCK_CALENDAR_BOOKINGS.filter((item) => item.status !== 'cancelled'), ...ledger.blocks];
  const takers = MOCK_PEOPLE.filter(
    (person) =>
      person.id !== booking.staffId &&
      doesService(person.id, booking.service) &&
      bookingFits(hoursOf(person.id), booking) &&
      !firstClash({ staffId: person.id, startsAt: booking.startsAt, endsAt: booking.endsAt }, busy),
  );
  const onlyThem = !MOCK_PEOPLE.some((person) => person.id !== booking.staffId && doesService(person.id, booking.service));
  // staff first, the owner last, like the design
  return structuredClone({ booking, onlyThem, takers: [...takers.filter((item) => item.role === 'staff'), ...takers.filter((item) => item.role === 'owner')] });
}

/** refuses the whole change when a booking has no decision, or its taker is no longer free */
export function sortBookings(bookings: BookingToSort[], decisions: RemovalDecisions): SortedBooking[] {
  for (const { booking, takers } of bookings) {
    const decision = decisions[booking.id];
    if (!decision) throw new AuthApiError('server', 'Every booking needs a decision');
    if (decision.kind === 'give' && !takers.some((item) => item.id === decision.memberId)) throw new AuthApiError('server', 'They are no longer free at that time');
  }
  return bookings.map(({ booking }) => {
    const decision = decisions[booking.id]!;
    const item = MOCK_CALENDAR_BOOKINGS.find((entry) => entry.id === booking.id)!;
    const theirs = MOCK_STAFF_BOOKINGS[item.staffId];
    const index = theirs?.findIndex((entry) => entry.id === booking.id) ?? -1;
    const [onHome] = index >= 0 ? theirs!.splice(index, 1) : [];
    if (decision.kind !== 'give') {
      item.status = 'cancelled';
      return { customerFirstName: item.customerFirstName, takenBy: null };
    }
    const taker = personOf(decision.memberId);
    item.staffId = taker.id;
    item.staffName = taker.name;
    if (onHome) MOCK_STAFF_BOOKINGS[taker.id] = [...(MOCK_STAFF_BOOKINGS[taker.id] ?? []), onHome];
    return { customerFirstName: item.customerFirstName, takenBy: structuredClone(taker) };
  });
}

/** how things were before a save, so Undo can put them back */
const undo = new Map<string, () => void>();

function snapshot(memberId: string): () => void {
  const hours = structuredClone(hoursOf(memberId));
  const allowed = mayBlockOwnTime(memberId);
  const bookings = structuredClone(MOCK_CALENDAR_BOOKINGS);
  const staffBookings = structuredClone(MOCK_STAFF_BOOKINGS);
  return () => {
    setMockAvailability(hours);
    setMayBlockOwnTime(memberId, allowed);
    MOCK_CALENDAR_BOOKINGS.splice(0, MOCK_CALENDAR_BOOKINGS.length, ...bookings);
    Object.assign(MOCK_STAFF_BOOKINGS, staffBookings);
  };
}

const clashesWith = (memberId: string, { weekly, breaks }: HoursChange) => {
  const before = hoursOf(memberId);
  return findClashes(before, { ...before, weekly, breaks }, MOCK_CALENDAR_BOOKINGS).map(toSort);
};

function bookingsDuring(memberId: string, { date, start, end }: TimeOffDraft): CalendarBooking[] {
  const from = isoAt(date, start ?? '00:00');
  const to = end ? isoAt(date, end) : null;
  return MOCK_CALENDAR_BOOKINGS.filter(
    (item) => item.staffId === memberId && item.status !== 'cancelled' && dateKeyOf(item.startsAt) === date && new Date(item.startsAt) >= new Date() && item.endsAt > from && (to === null || item.startsAt < to),
  ).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

function addTimeOff(memberId: string, { date, start, end, reason }: TimeOffDraft) {
  if (start && end) ledger.blocks.push({ id: newId('blk'), staffId: memberId, startsAt: isoAt(date, start), endsAt: isoAt(date, end), reason });
  else setMockAvailability(applyChange(hoursOf(memberId), { kind: 'days-off', from: date, to: date, reason }, () => newId('d')));
}

function ownTimeOnly(draft: TimeOffDraft) {
  if (!mayBlockOwnTime(me())) throw new AuthApiError('forbidden', 'The owner sets your time off');
  if (draft.start && draft.end && draft.end <= draft.start) throw new AuthApiError('server', 'Time off must end after it starts');
}

function requestOf(id: string): StoredRequest {
  const found = readRequests().find((item) => item.id === id);
  if (!found) throw new AuthApiError('not-found', 'This request was already sorted');
  return found;
}

export const mockTeamHoursApi: TeamHoursApi = {
  canBlockHours: true,

  async getTeamHours() {
    await wait(350);
    ownerOnly();
    return MOCK_PEOPLE.map((person) => personHours(person.id));
  },

  async getMyHours() {
    await wait(350);
    return personHours(me());
  },

  async checkHours(memberId, change) {
    await wait(450);
    ownerOnly();
    return clashesWith(memberId, change);
  },

  async saveHours(memberId, change, decisions) {
    await wait(600);
    ownerOnly();
    const restore = snapshot(memberId);
    const sorted = sortBookings(clashesWith(memberId, change), decisions);
    setMockAvailability({ ...hoursOf(memberId), weekly: structuredClone(change.weekly), breaks: structuredClone(change.breaks) });
    setMayBlockOwnTime(memberId, change.canBlockOwnTime);
    const undoId = newId('u');
    undo.set(undoId, restore);
    return { person: personHours(memberId), sorted, keptOutside: 0, undoId };
  },

  async undoHours(undoId) {
    await wait(400);
    ownerOnly();
    const restore = undo.get(undoId);
    if (!restore) throw new AuthApiError('not-found', 'This can no longer be undone');
    restore();
    // older snapshots no longer match what's saved
    undo.clear();
  },

  async blockMyTime(draft) {
    await wait(500);
    ownTimeOnly(draft);
    const bookings = bookingsDuring(me(), draft);
    if (bookings.length > 0) return { status: 'has-bookings', bookings: structuredClone(bookings) };
    addTimeOff(me(), draft);
    return { status: 'blocked' };
  },

  async requestTimeOff(draft) {
    await wait(500);
    ownTimeOnly(draft);
    const { date, start, end, reason } = draft;
    writeRequests([...readRequests(), { id: newId('r'), memberId: me(), date, start, end, reason }]);
  },

  async getRequests() {
    await wait(250);
    ownerOnly();
    return readRequests().filter((item) => MOCK_PEOPLE.some((person) => person.id === item.memberId)).map(({ memberId, ...draft }) => ({ ...draft, person: structuredClone(personOf(memberId)), bookings: bookingsDuring(memberId, draft).map(toSort) }));
  },

  async acceptRequest(id, decisions) {
    await wait(600);
    ownerOnly();
    const request = requestOf(id);
    sortBookings(bookingsDuring(request.memberId, request).map(toSort), decisions);
    addTimeOff(request.memberId, request);
    writeRequests(readRequests().filter((item) => item.id !== id));
    undo.clear();
  },

  async declineRequest(id) {
    await wait(450);
    ownerOnly();
    requestOf(id);
    writeRequests(readRequests().filter((item) => item.id !== id));
  },
};

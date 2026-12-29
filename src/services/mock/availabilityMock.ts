// same team as teamMock, staff is always Chioma. Ngozi has two bookings a few
// working days out, so a day off over them hits the clash screen. resets on reload

import { applyChange, dateKey, findClashes, openTimes, weekdayOfKey } from '@/lib/availability';
import { dateKeyOf, firstClash, type BusySpan } from '@/lib/slots';
import { AuthApiError } from '../authTypes';
import type { Availability, AvailabilityApi, CalendarBooking, TeamPerson, WeeklyHours } from '../availabilityTypes';
import { ledger, ledgerBusy } from './slotLedger';
import { WEEKDAYS, type Weekday } from '../businessTypes';
import { mockBusinessControls } from './businessMock';
import { MOCK_SIGNED_IN_STAFF_ID, MOCK_STAFF_BOOKINGS } from './teamMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PEOPLE: TeamPerson[] = [
  { id: 'm1', name: 'Ngozi', role: 'owner' },
  { id: 'm2', name: 'Chioma', role: 'staff', title: 'Stylist' },
  { id: 'm3', name: 'Blessing', role: 'staff', title: 'Stylist' },
];

const SERVICE_MINUTES: Record<string, number> = { Braids: 180, 'Wig install': 120, 'Relaxer and trim': 90 };

const SERVICE_DEPOSIT: Record<string, number> = { Braids: 2000, 'Wig install': 3600 };

function week(start: string, end: string, days: readonly Weekday[]): WeeklyHours {
  return Object.fromEntries(WEEKDAYS.map((day) => [day, { open: days.includes(day), start, end }])) as WeeklyHours;
}

const keyIn = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateKey(date);
};

const availability: Record<string, Availability> = {
  m1: {
    memberId: 'm1',
    weekly: { ...week('09:00', '18:00', ['mon', 'tue', 'wed', 'thu', 'fri']), sat: { open: true, start: '10:00', end: '16:00' } },
    breaks: [{ id: 'k1', label: 'Lunch', start: '13:00', end: '13:30', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] }],
    daysOff: [],
  },
  m2: {
    memberId: 'm2',
    weekly: week('10:00', '19:00', ['tue', 'wed', 'thu', 'fri', 'sat']),
    // everyone shares the 13:00 lunch, so the Everyone view shows it like the design
    breaks: [{ id: 'k2', label: 'Lunch', start: '13:00', end: '13:30', days: ['tue', 'wed', 'thu', 'fri', 'sat'] }],
    daysOff: [{ id: 'd1', from: keyIn(12), to: keyIn(12), reason: 'leave' }],
  },
  m3: {
    memberId: 'm3',
    weekly: week('09:00', '17:00', ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']),
    breaks: [{ id: 'k3', label: 'Lunch', start: '13:00', end: '13:30', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] }],
    daysOff: [],
  },
};

function booking(id: string, staffId: string, daysFromToday: number, hour: number, service: string, customer: string, status: CalendarBooking['status']): CalendarBooking {
  const start = new Date();
  start.setDate(start.getDate() + daysFromToday);
  start.setHours(hour, 0, 0, 0);
  const end = new Date(start.getTime() + (SERVICE_MINUTES[service] ?? 60) * 60_000);
  const staffName = PEOPLE.find((person) => person.id === staffId)?.name ?? '';
  const customerPhone = `+234803555${String(1000 + ((customer.length * 37 + hour * 11) % 9000)).padStart(4, '0')}`;
  return { id, startsAt: start.toISOString(), endsAt: end.toISOString(), service, customerFirstName: customer, status, staffId, staffName, customerPhone, bookedVia: 'link', depositPaid: status === 'confirmed' ? (SERVICE_DEPOSIT[service] ?? 0) : 0 };
}

/** keeps the clash bookings a few working days ahead of today */
function ngoziWorkingDays(count: number): number[] {
  const result: number[] = [];
  for (let offset = 3; result.length < count && offset < 30; offset++) {
    if (availability.m1!.weekly[weekdayOfKey(keyIn(offset))].open) result.push(offset);
  }
  return result;
}

const [clashA = 3, clashB = 4] = ngoziWorkingDays(2);

/** b1-b3 are shared with Home and the booking page */
export const MOCK_CALENDAR_BOOKINGS: CalendarBooking[] = [
  ...Object.entries(MOCK_STAFF_BOOKINGS).flatMap(([staffId, list]) =>
    list.map((item) => {
      const hour = new Date(item.startsAt).getHours();
      const daysFromToday = Math.round((new Date(item.startsAt).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
      return booking(item.id, staffId, daysFromToday, hour, item.service, item.customerFirstName, item.status);
    }),
  ),
  booking('c1', 'm1', 0, 14, 'Wig install', 'Tola', 'pending'),
  booking('c2', 'm1', clashA, 10, 'Braids', 'Ada', 'confirmed'),
  booking('c3', 'm1', clashB, 14, 'Wig install', 'Tola', 'confirmed'),
  booking('c4', 'm3', 2, 10, 'Braids', 'Kemi', 'confirmed'),
  // yesterday's, done: M-18.1 offers the next visit from it
  booking('p1', 'm2', -1, 11, 'Braids', 'Ada', 'confirmed'),
];

const isStaff = () => mockBusinessControls.getRole() === 'staff';

/** bookings, live holds and blocks, shaped like bookings so openTimes can skip them */
export function mockBusyAsBookings(now: Date = new Date(), exceptHoldId?: string): CalendarBooking[] {
  const asBooking = (span: BusySpan, index: number): CalendarBooking => ({
    id: `busy-${index}`,
    ...span,
    service: '',
    customerFirstName: '',
    status: 'confirmed',
    staffName: '',
  });
  return [...MOCK_CALENDAR_BOOKINGS, ...ledgerBusy(now, exceptHoldId).map(asBooking)];
}

export function mockAvailabilityOf(memberId: string): Availability | undefined {
  return availability[memberId];
}

export function setMockAvailability(next: Availability) {
  availability[next.memberId] = next;
}

const OWN_TIME_KEY = 'glyfa.mock.blockOwnTime';

/** M-34: the owner decides who can block their own time. on until turned off */
export function mayBlockOwnTime(memberId: string): boolean {
  try {
    return (JSON.parse(window.localStorage.getItem(OWN_TIME_KEY) ?? '{}') as Record<string, boolean>)[memberId] ?? true;
  } catch {
    return true;
  }
}

export function setMayBlockOwnTime(memberId: string, canBlock: boolean) {
  try {
    const current = JSON.parse(window.localStorage.getItem(OWN_TIME_KEY) ?? '{}') as Record<string, boolean>;
    window.localStorage.setItem(OWN_TIME_KEY, JSON.stringify({ ...current, [memberId]: canBlock }));
  } catch {
    // stays on
  }
}

function ownTimeAllowed(memberId: string) {
  if (isStaff() && !mayBlockOwnTime(memberId)) throw new AuthApiError('forbidden', 'The owner sets your time off');
}

export const MOCK_PEOPLE: readonly TeamPerson[] = PEOPLE;

export function removeMockPerson(memberId: string) {
  const index = PEOPLE.findIndex((person) => person.id === memberId && person.role === 'staff');
  if (index >= 0) PEOPLE.splice(index, 1);
}

function allowed(memberId: string) {
  if (isStaff() && memberId !== MOCK_SIGNED_IN_STAFF_ID) throw new AuthApiError('forbidden', 'Staff can only see their own hours');
  const found = availability[memberId];
  if (!found) throw new AuthApiError('not-found', 'Team member not found');
  return found;
}

const newId = () => `d${Date.now()}`;

export const mockAvailabilityApi: AvailabilityApi = {
  async listPeople() {
    await wait(250);
    return structuredClone(isStaff() ? PEOPLE.filter((person) => person.id === MOCK_SIGNED_IN_STAFF_ID) : PEOPLE);
  },

  async getAvailability(memberId) {
    await wait(350);
    return structuredClone(allowed(memberId));
  },

  async getBookings(from, to, memberId) {
    await wait(400);
    if (isStaff() && memberId !== MOCK_SIGNED_IN_STAFF_ID) throw new AuthApiError('forbidden', 'Staff only see their own bookings');
    return structuredClone(
      MOCK_CALENDAR_BOOKINGS.filter((item) => {
        const key = dateKey(new Date(item.startsAt));
        return key >= from && key <= to && item.status !== 'cancelled' && (memberId === null || item.staffId === memberId);
      }),
    );
  },

  async checkChange(memberId, change) {
    await wait(600);
    const before = allowed(memberId);
    if (isStaff() && change.kind === 'weekly') throw new AuthApiError('forbidden', 'The owner sets weekly hours');
    return structuredClone(findClashes(before, applyChange(before, change, newId), MOCK_CALENDAR_BOOKINGS));
  },

  async applyChange(memberId, change, onClash) {
    await wait(800);
    const before = allowed(memberId);
    if (isStaff() && change.kind === 'weekly') throw new AuthApiError('forbidden', 'The owner sets weekly hours');
    const after = applyChange(before, change, newId);
    if (change.kind === 'days-off') ownTimeAllowed(memberId);
    const clashes = findClashes(before, after, MOCK_CALENDAR_BOOKINGS);
    if (onClash === 'ask-to-rebook') {
      for (const clash of clashes) {
        const item = MOCK_CALENDAR_BOOKINGS.find((entry) => entry.id === clash.id);
        if (item) item.status = 'cancelled';
      }
    }
    availability[memberId] = after;
    return {
      availability: structuredClone(after),
      rebookAsked: onClash === 'ask-to-rebook' ? clashes.map((clash) => clash.customerFirstName) : [],
    };
  },

  async getOpenTimes(memberId, date) {
    await wait(400);
    return openTimes(allowed(memberId), mockBusyAsBookings(), date);
  },

  async getBlocks(from, to, memberId) {
    await wait(300);
    if (isStaff() && memberId !== MOCK_SIGNED_IN_STAFF_ID) throw new AuthApiError('forbidden', 'Staff only see their own time');
    return structuredClone(
      ledger.blocks.filter((block) => {
        const key = dateKeyOf(block.startsAt);
        return key >= from && key <= to && (memberId === null || block.staffId === memberId);
      }),
    );
  },

  async blockTime(memberId, block) {
    await wait(600);
    allowed(memberId);
    ownTimeAllowed(memberId);
    if (block.endsAt <= block.startsAt) throw new AuthApiError('server', 'A block must end after it starts');
    const clash = firstClash(
      { staffId: memberId, startsAt: block.startsAt, endsAt: block.endsAt },
      MOCK_CALENDAR_BOOKINGS.filter((item) => item.status !== 'cancelled'),
    );
    if (clash) return { status: 'overlaps', booking: structuredClone(clash) };
    const saved = { id: `blk${Date.now()}`, staffId: memberId, ...block };
    ledger.blocks.push(saved);
    return { status: 'blocked', block: structuredClone(saved) };
  },
};

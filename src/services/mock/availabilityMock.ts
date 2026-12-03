// fake working hours and days off backend (M-16). off with VITE_USE_MOCK_API=false
//
// the team matches teamMock: Ngozi (owner), Chioma and Blessing (staff). staff are always Chioma
// and only see and change themselves; weekly hours are owner only.
// Ngozi has two confirmed bookings a few working days ahead, so days off over them show the
// clash screen. "Ask them to rebook" cancels those bookings here; "Keep" leaves them.
// everything resets on reload

import { applyChange, dateKey, findClashes, openTimes, weekdayOfKey } from '@/lib/availability';
import { AuthApiError } from '../authTypes';
import type { Availability, AvailabilityApi, CalendarBooking, TeamPerson, WeeklyHours } from '../availabilityTypes';
import { WEEKDAYS, type Weekday } from '../businessTypes';
import { mockBusinessControls } from './businessMock';
import { MOCK_SIGNED_IN_STAFF_ID, MOCK_STAFF_BOOKINGS } from './teamMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PEOPLE: TeamPerson[] = [
  { id: 'm1', name: 'Ngozi', role: 'owner' },
  { id: 'm2', name: 'Chioma', role: 'staff' },
  { id: 'm3', name: 'Blessing', role: 'staff' },
];

const SERVICE_MINUTES: Record<string, number> = { Braids: 180, 'Wig install': 120, 'Relaxer and trim': 90 };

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
    breaks: [{ id: 'k2', label: 'Lunch', start: '14:00', end: '14:30', days: ['tue', 'wed', 'thu', 'fri', 'sat'] }],
    daysOff: [{ id: 'd1', from: keyIn(12), to: keyIn(12), reason: 'leave' }],
  },
  m3: {
    memberId: 'm3',
    weekly: week('09:00', '17:00', ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']),
    breaks: [{ id: 'k3', label: 'Lunch', start: '12:00', end: '12:30', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] }],
    daysOff: [],
  },
};

function booking(id: string, staffId: string, daysFromToday: number, hour: number, service: string, customer: string, status: CalendarBooking['status']): CalendarBooking {
  const start = new Date();
  start.setDate(start.getDate() + daysFromToday);
  start.setHours(hour, 0, 0, 0);
  const end = new Date(start.getTime() + (SERVICE_MINUTES[service] ?? 60) * 60_000);
  const staffName = PEOPLE.find((person) => person.id === staffId)?.name ?? '';
  return { id, startsAt: start.toISOString(), endsAt: end.toISOString(), service, customerFirstName: customer, status, staffId, staffName };
}

/** the next working days for Ngozi from a few days out, so the clash demo always has two */
function ngoziWorkingDays(count: number): number[] {
  const result: number[] = [];
  for (let offset = 3; result.length < count && offset < 30; offset++) {
    if (availability.m1!.weekly[weekdayOfKey(keyIn(offset))].open) result.push(offset);
  }
  return result;
}

const [clashA = 3, clashB = 4] = ngoziWorkingDays(2);

/** every booking the calendar knows about. b1 to b3 are the same ones Home and the booking page use */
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
];

const isStaff = () => mockBusinessControls.getRole() === 'staff';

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
    return openTimes(allowed(memberId), MOCK_CALENDAR_BOOKINGS, date);
  },
};

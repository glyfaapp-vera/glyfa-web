// hours, breaks and days off: /business/calendar on staging Swagger (business-calendar). the
// calendar's bookings come from GET /business/calendar. block time has no endpoint yet, so it keeps
// the proposed path in the README. what hours and days off need is live with the team, see hoursApi.ts.
// the web only signs owners in for now (see businessReal's viewer), so everything goes through the
// owner's members/{memberId} routes, which also take the owner's own id. staff will need the /me routes

import { addDays, dateKey, openTimes } from '@/lib/availability';
import type {
  Availability,
  AvailabilityApi,
  AvailabilityChange,
  BlockResult,
  Break,
  CalendarBooking,
  DayOffReason,
  TeamPerson,
  WeeklyHours,
} from '../availabilityTypes';
import { WEEKDAYS, type Weekday } from '../businessTypes';
import { apiRequest } from '../http';
import { call } from './authReal';
import { API_DAYS, fromApiTime, toApiTime } from './businessReal';
import { readStaffServices } from './serviceReal';
import { upcomingOf } from './upcomingBookings';

interface ApiBreak {
  id: string;
  name: string;
  /** time of day as a 1970-01-01 ISO date, like opening hours */
  startTime: string;
  endTime: string;
}

interface ApiDay<B = ApiBreak> {
  enabled: boolean;
  openingTime?: string | null;
  closingTime?: string | null;
  breaks?: B[];
}

export interface ApiCalendar {
  businessId: string;
  member: { id: string; name: string; role: 'OWNER' | 'STAFF' };
  timeZone: string;
  permissions: { canSetDaysOff: boolean; canSetHours: boolean };
  weeklyHours: Record<string, ApiDay>;
  daysOff: { id: string; startDate: string; endDate: string; reason: DayOffReason }[];
}

interface ApiConflict {
  bookingId: string;
  serviceName: string;
  startsAt: string;
  endsAt: string;
}

interface ApiStaffMember {
  id: string;
  name: string;
  role: 'OWNER' | 'STAFF';
  roleInBusiness?: string | null;
  status: 'ACTIVE' | 'PENDING' | 'EXPIRED';
}

// what a closed day shows if it's opened again, as with opening hours
const CLOSED_DAY = { start: '09:00', end: '18:00' };

/** one event from GET /business/calendar. breaks, days off and closed days come from the member's own calendar */
export interface ApiCalendarEvent {
  eventId: string;
  type: 'booking' | 'break' | 'day_off' | 'closed' | string;
  bookingId?: string;
  memberId: string;
  memberName: string;
  startsAt?: string;
  endsAt?: string;
  /** the end plus the time kept free after it */
  blockedUntil?: string;
  status?: 'scheduled' | 'completed' | string;
  serviceName?: string;
  customerName?: string | null;
  customerPhoneNumber?: string | null;
}

/** the backend reads 31 days at most */
const CALENDAR_DAYS = 31;

/** a booking event as the calendar shows it. busy = up to the end of the time kept free after it */
export function toCalendarBooking(event: ApiCalendarEvent, busy = false): CalendarBooking | null {
  if (event.type !== 'booking' || !event.bookingId || !event.startsAt || !event.endsAt) return null;
  return {
    id: event.bookingId,
    startsAt: event.startsAt,
    endsAt: (busy && event.blockedUntil) || event.endsAt,
    service: event.serviceName ?? '',
    customerFirstName: event.customerName?.trim().split(/\s+/)[0] ?? '',
    // only scheduled and completed bookings come back
    status: 'confirmed',
    staffId: event.memberId,
    staffName: event.memberName,
    customerPhone: event.customerPhoneNumber ?? null,
  };
}

/**
 * bookings that start on the device's days from..to. the backend goes by UTC days, so a day either
 * side is read too, in pieces of 31 days
 */
async function readCalendarBookings(from: string, to: string, memberId: string | null, busy = false): Promise<CalendarBooking[]> {
  const last = addDays(to, 1);
  const found = new Map<string, CalendarBooking>();
  for (let start = addDays(from, -1); start <= last; start = addDays(start, CALENDAR_DAYS)) {
    const end = addDays(start, CALENDAR_DAYS - 1) < last ? addDays(start, CALENDAR_DAYS - 1) : last;
    const query = new URLSearchParams({ from: start, to: end });
    if (memberId) query.set('memberId', memberId);
    const { events } = await apiRequest<{ events: ApiCalendarEvent[] }>(`/business/calendar?${query}`);
    for (const event of events) {
      const booking = toCalendarBooking(event, busy);
      const day = booking && dateKey(new Date(booking.startsAt));
      if (booking && day && day >= from && day <= to) found.set(booking.id, booking);
    }
  }
  return [...found.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

const member = (memberId: string) => `/business/calendar/members/${encodeURIComponent(memberId)}`;

export function toAvailability(api: ApiCalendar): Availability {
  const weekly = Object.fromEntries(
    WEEKDAYS.map((day) => {
      const entry = api.weeklyHours[API_DAYS[day]];
      return [
        day,
        {
          open: Boolean(entry?.enabled),
          start: fromApiTime(entry?.openingTime) ?? CLOSED_DAY.start,
          end: fromApiTime(entry?.closingTime) ?? CLOSED_DAY.end,
        },
      ];
    }),
  ) as WeeklyHours;

  // the backend keeps breaks per day; the screens show one break on several days, so the same
  // name and times on different days become one break
  const breaks = new Map<string, Break>();
  for (const day of WEEKDAYS) {
    for (const entry of api.weeklyHours[API_DAYS[day]]?.breaks ?? []) {
      const start = fromApiTime(entry.startTime) ?? '';
      const end = fromApiTime(entry.endTime) ?? '';
      const key = `${entry.name}|${start}|${end}`;
      const existing = breaks.get(key);
      if (existing) existing.days.push(day);
      else breaks.set(key, { id: entry.id, label: entry.name, start, end, days: [day] });
    }
  }

  return {
    memberId: api.member.id,
    weekly,
    breaks: [...breaks.values()],
    daysOff: api.daysOff.map((dayOff) => ({ id: dayOff.id, from: dayOff.startDate, to: dayOff.endDate, reason: dayOff.reason })),
  };
}

/** all seven days, each with its full set of breaks, so the week is replaced as a whole */
export function toApiWeek(weekly: WeeklyHours, breaks: Break[]): Record<string, ApiDay<Omit<ApiBreak, 'id'>>> {
  const dayBreaks = (day: Weekday) =>
    breaks.filter((entry) => entry.days.includes(day)).map((entry) => ({ name: entry.label, startTime: toApiTime(entry.start), endTime: toApiTime(entry.end) }));
  return Object.fromEntries(
    WEEKDAYS.map((day) => {
      const { open, start, end } = weekly[day];
      return [
        API_DAYS[day],
        open ? { enabled: true, openingTime: toApiTime(start), closingTime: toApiTime(end), breaks: dayBreaks(day) } : { enabled: false, breaks: [] },
      ];
    }),
  );
}

export const getCalendar = (memberId: string) => apiRequest<ApiCalendar>(member(memberId));

async function getConflicts(memberId: string, from: string, to: string): Promise<CalendarBooking[]> {
  const query = new URLSearchParams({ startDate: from, endDate: to });
  const [{ bookings }, services] = await Promise.all([
    apiRequest<{ bookings: ApiConflict[] }>(`${member(memberId)}/days-off/conflicts?${query}`),
    readStaffServices(memberId),
  ]);
  // this route never says who the customer is, the person's upcoming bookings do
  const names = new Map(upcomingOf(services).map(({ booking }) => [booking.id, booking.customerFirstName]));
  return bookings.map((booking) => ({
    id: booking.bookingId,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    service: booking.serviceName,
    customerFirstName: names.get(booking.bookingId) ?? '',
    // only scheduled bookings come back
    status: 'confirmed',
    staffId: memberId,
    staffName: services.staffMember.name,
  }));
}

async function saveWeek(memberId: string, change: Exclude<AvailabilityChange, { kind: 'days-off' }>) {
  // a breaks-only change keeps the hours as they are
  const weekly = change.kind === 'weekly' ? change.weekly : toAvailability(await getCalendar(memberId)).weekly;
  await apiRequest<unknown>(`${member(memberId)}/weekly-hours`, { method: 'PUT', body: toApiWeek(weekly, change.breaks) });
}

/** the owner isn't in the staff list; their own calendar has the id the other routes take */
export async function readOwner(): Promise<TeamPerson> {
  const { business } = await apiRequest<{ business: { id: string } }>('/business/profile');
  const { member: me } = await apiRequest<ApiCalendar>(`/business/calendar/me?${new URLSearchParams({ businessId: business.id })}`);
  return { id: me.id, name: me.name, role: me.role === 'OWNER' ? 'owner' : 'staff' };
}

export const realAvailabilityApi: AvailabilityApi = {
  // the owner first, from their own calendar, then active staff
  listPeople: () =>
    call(async () => {
      const [owner, { staffMembers }] = await Promise.all([readOwner(), apiRequest<{ staffMembers: ApiStaffMember[] }>('/business/staff')]);
      const staff = staffMembers
        .filter((person) => person.status === 'ACTIVE' && person.role !== 'OWNER' && person.id !== owner.id)
        .map((person): TeamPerson => ({ id: person.id, name: person.name, role: 'staff', title: person.roleInBusiness ?? undefined }));
      return [owner, ...staff];
    }),

  getAvailability: (memberId) => call(async () => toAvailability(await getCalendar(memberId))),

  getBookings: (from, to, memberId) => call(() => readCalendarBookings(from, to, memberId)),

  // only days off have a preview. hours and breaks don't touch bookings on the backend
  checkChange: (memberId, change) => call(async () => (change.kind === 'days-off' ? getConflicts(memberId, change.from, change.to) : [])),

  applyChange: (memberId, change, onClash) =>
    call(async () => {
      if (change.kind !== 'days-off') {
        await saveWeek(memberId, change);
        return { availability: toAvailability(await getCalendar(memberId)), rebookAsked: [] };
      }
      // every booking in the way needs the owner's choice; it's the one they made on the clash step
      const clashes = await getConflicts(memberId, change.from, change.to);
      const decision = onClash === 'ask-to-rebook' ? 'ask_to_rebook' : 'keep';
      await apiRequest<unknown>(`${member(memberId)}/days-off`, {
        method: 'POST',
        body: {
          startDate: change.from,
          endDate: change.to,
          // the API has no 'personal'
          reason: change.reason === 'personal' ? 'other' : change.reason,
          bookingDecisions: clashes.map((booking) => ({ bookingId: booking.id, decision })),
        },
      });
      return {
        availability: toAvailability(await getCalendar(memberId)),
        rebookAsked: onClash === 'ask-to-rebook' ? clashes.map((booking) => booking.customerFirstName) : [],
      };
    }),

  // worked out here, like the mock: working time less breaks, days off and upcoming bookings
  getOpenTimes: (memberId, date) =>
    call(async () => {
      const [calendar, bookings] = await Promise.all([getCalendar(memberId), readCalendarBookings(date, date, memberId, true)]);
      return openTimes(toAvailability(calendar), bookings, date);
    }),

  // TODO(backend): no block time yet, so there are none to show
  getBlocks: () => Promise.resolve([]),

  // TODO(backend): no endpoint yet
  blockTime: (memberId, block) =>
    call(() => apiRequest<BlockResult>(`/availability/${encodeURIComponent(memberId)}/blocks`, { method: 'POST', body: block })),
};

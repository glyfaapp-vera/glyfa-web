// the bookings the calendar has read, kept by id so a visit opens without a single-booking route
// (there isn't one). kept for the tab's life, so a refresh on the phone's visit page still finds it

import { apiRequest } from '../http';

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
  serviceId?: string;
  serviceName?: string;
  customerName?: string | null;
  customerPhoneNumber?: string | null;
}

const KEY = 'glyfa.calendarBookings';
/** enough for a few months of a busy calendar */
const KEEP = 500;

function readAll(): Record<string, ApiCalendarEvent> {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, ApiCalendarEvent>) : {};
  } catch {
    return {};
  }
}

/** keeps the bookings among the events, newest read last */
export function rememberEvents(events: readonly ApiCalendarEvent[]) {
  const bookings = events.filter((event) => event.type === 'booking' && event.bookingId);
  if (bookings.length === 0) return;
  const all = readAll();
  for (const event of bookings) {
    delete all[event.bookingId!];
    all[event.bookingId!] = event;
  }
  const ids = Object.keys(all);
  for (const id of ids.slice(0, Math.max(0, ids.length - KEEP))) delete all[id];
  try {
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // storage full or off: the visit is looked up again instead
  }
}

export const rememberedEvent = (bookingId: string): ApiCalendarEvent | null => readAll()[bookingId] ?? null;

/** the backend reads 31 days at most */
const CALENDAR_DAYS = 31;

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/**
 * a booking that wasn't read in this tab: looked for from a month back to two months ahead,
 * a month at a time. null when it isn't there
 */
export async function findEvent(bookingId: string, now = new Date()): Promise<ApiCalendarEvent | null> {
  const remembered = rememberedEvent(bookingId);
  if (remembered) return remembered;
  for (const offset of [0, -1, 1]) {
    const from = new Date(now.getTime() + offset * CALENDAR_DAYS * 86_400_000);
    const to = new Date(from.getTime() + (CALENDAR_DAYS - 1) * 86_400_000);
    const { events } = await apiRequest<{ events: ApiCalendarEvent[] }>(`/business/calendar?${new URLSearchParams({ from: dayOf(from), to: dayOf(to) })}`);
    rememberEvents(events);
    const found = events.find((event) => event.type === 'booking' && event.bookingId === bookingId);
    if (found) return found;
  }
  return null;
}

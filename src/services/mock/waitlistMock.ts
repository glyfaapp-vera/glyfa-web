// the waitlist, kept in localStorage so the customer's tab and the owner's see the same line.
// today starts with three people, as M-21.4 draws it: Amaka (w1) holds a freed 2:00 pm for
// 15 minutes, Kemi (w2) is #2, Grace (w3) is #3. /waitlist/w1 shows the offer, /waitlist/w2 the line

import { dateKey } from '@/lib/availability';
import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import type { ConfirmedBooking } from '../customerBookingTypes';
import type { DayPart, WaitlistApi, WaitlistEntry, WaitlistOffer } from '../waitlistTypes';
import { MOCK_CALENDAR_BOOKINGS, MOCK_PEOPLE } from './availabilityMock';
import { mockSlug } from './bookingLinkMock';
import { mockBusinessControls } from './businessMock';
import { mockServiceCatalog } from './serviceMock';

const RESEND_MS = 30_000;
const MOCK_CODE = '123456';
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const KEY = 'glyfa.mock.waitlist';
export const HOLD_MS = 15 * 60_000;

interface Stored {
  id: string;
  name: string;
  serviceId: string;
  service: string;
  minutes: number;
  memberId: string | null;
  date: string;
  parts: DayPart[];
  status: WaitlistEntry['status'];
  offer: WaitlistOffer | null;
  booking: ConfirmedBooking | null;
  joinedAt: string;
}

interface Store {
  autoOffer: boolean;
  entries: Stored[];
  lastFreed: { startsAt: string; staffName: string; offeredTo: string } | null;
}

function at(hour: number, minute = 0) {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function seed(): Store {
  const today = dateKey(new Date());
  const service = (name: string) => mockServiceCatalog().find((item) => item.name === name);
  const wig = service('Wig install');
  const braids = service('Braids');
  const wash = service('Wash and style');
  const offer: WaitlistOffer = { startsAt: at(14), endsAt: at(14 + (wig?.minutes ?? 120) / 60), memberName: 'Blessing', price: wig?.price ?? 12000, expiresAt: new Date(Date.now() + HOLD_MS - 28_000).toISOString() };
  const base = { date: today, booking: null, joinedAt: new Date(Date.now() - 3_600_000).toISOString() };
  return {
    autoOffer: true,
    lastFreed: { startsAt: offer.startsAt, staffName: 'Blessing', offeredTo: 'Amaka' },
    entries: [
      { ...base, id: 'w1', name: 'Amaka Eze', serviceId: wig?.id ?? 's2', service: wig?.name ?? 'Wig install', minutes: wig?.minutes ?? 120, memberId: null, parts: ['afternoon'], status: 'offered', offer },
      { ...base, id: 'w2', name: 'Kemi Ojo', serviceId: braids?.id ?? 's1', service: braids?.name ?? 'Braids', minutes: braids?.minutes ?? 180, memberId: 'm2', parts: ['morning'], status: 'waiting', offer: null },
      { ...base, id: 'w3', name: 'Grace Ibe', serviceId: wash?.id ?? 's4', service: wash?.name ?? 'Wash and style', minutes: wash?.minutes ?? 45, memberId: null, parts: [], status: 'waiting', offer: null },
    ],
  };
}

function read(): Store {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    // fall through to the sample
  }
  const fresh = seed();
  write(fresh);
  return fresh;
}

function write(store: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // it just won't survive a reload
  }
}

const inLine = (entry: Stored) => entry.status === 'waiting' || entry.status === 'offered';

/** a hold that ran out goes to the next person; the one who had it goes to the back */
function settle(store: Store, now = Date.now()): Store {
  const expired = store.entries.find((entry) => entry.status === 'offered' && entry.offer && Date.parse(entry.offer.expiresAt) <= now);
  if (!expired?.offer) return store;
  return passOn(store, expired.id);
}

/** the offer moves to the next person in line (if offering is automatic); the skipper stays, at the back */
function passOn(store: Store, id: string): Store {
  const entry = store.entries.find((item) => item.id === id);
  if (!entry?.offer) return store;
  const offer = entry.offer;
  const others = store.entries.filter((item) => item.id !== id);
  const moved: Stored = { ...entry, status: 'waiting', offer: null };
  const next = store.autoOffer ? others.find((item) => item.status === 'waiting' && item.date === entry.date) : undefined;
  const entries = [...others.map((item) => (item === next ? { ...item, status: 'offered' as const, offer: { ...offer, expiresAt: new Date(Date.now() + HOLD_MS).toISOString() } } : item)), moved];
  return { ...store, entries, lastFreed: next ? { ...store.lastFreed!, offeredTo: next.name.split(' ')[0]! } : store.lastFreed };
}

function load(): Store {
  const store = read();
  const settled = settle(store);
  if (settled !== store) write(settled);
  return settled;
}

function toEntry(store: Store, entry: Stored): WaitlistEntry {
  const line = store.entries.filter((item) => item.date === entry.date && inLine(item));
  return structuredClone({
    id: entry.id,
    businessSlug: mockSlug(),
    customerFirstName: entry.name.split(' ')[0] ?? entry.name,
    service: entry.service,
    minutes: entry.minutes,
    memberName: entry.memberId ? (MOCK_PEOPLE.find((person) => person.id === entry.memberId)?.name ?? null) : null,
    date: entry.date,
    parts: entry.parts,
    position: Math.max(1, line.findIndex((item) => item.id === entry.id) + 1),
    status: entry.status,
    offer: entry.offer,
    booking: entry.booking,
  });
}

function find(store: Store, id: string): Stored {
  const entry = store.entries.find((item) => item.id === id);
  if (!entry) throw new AuthApiError('not-found', 'This waitlist link isn’t valid any more');
  return entry;
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

const codeOf = (id: string) => `GLY-${String(1000 + ([...id].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 11) % 9000)).padStart(4, '0')}`;

export const mockWaitlistApi: WaitlistApi = {
  support: { nextDay: true, leave: true, readEntry: true },

  async startJoin(slug, request, channel) {
    await wait(600);
    if (!mockServiceCatalog().some((item) => item.id === request.serviceId)) throw new AuthApiError('not-found', 'Service not found');
    if (!request.name.trim() || !request.phone) throw new AuthApiError('server', 'Add your name and number');
    return { entryId: `w${Date.now()}`, phone: request.phone, channel, resendAt: Date.now() + RESEND_MS, slug, request };
  },

  async resendJoin(check, channel) {
    await wait(400);
    return { ...check, channel, resendAt: Date.now() + RESEND_MS };
  },

  // the code is 123456 here, like the other customer codes on test data
  async verifyJoin(check, code) {
    await wait(600);
    if (code !== MOCK_CODE) return { status: 'wrong', triesLeft: null };
    const request = check.request;
    const store = load();
    const service = mockServiceCatalog().find((item) => item.id === request.serviceId);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    const entry: Stored = {
      id: check.entryId,
      name: request.name.trim(),
      serviceId: service.id,
      service: service.name,
      minutes: service.minutes,
      memberId: request.memberId,
      date: request.date,
      parts: request.parts,
      status: 'waiting',
      offer: null,
      booking: null,
      joinedAt: new Date().toISOString(),
    };
    const next = { ...store, entries: [...store.entries, entry] };
    write(next);
    return { status: 'ok', entry: toEntry(next, entry) };
  },

  async getEntry(id) {
    await wait(300);
    const store = load();
    return toEntry(store, find(store, id));
  },

  async leave(id) {
    await wait(400);
    let store = load();
    const entry = find(store, id);
    if (entry.status === 'offered') store = passOn(store, id);
    store = { ...store, entries: store.entries.map((item) => (item.id === id ? { ...item, status: 'left' as const, offer: null } : item)) };
    write(store);
    return toEntry(store, find(store, id));
  },

  async take(id) {
    await wait(600);
    const store = load();
    const entry = find(store, id);
    if (entry.status !== 'offered' || !entry.offer) throw new AuthApiError('conflict', 'The time was offered to the next person');
    const offer = entry.offer;
    const person = MOCK_PEOPLE.find((item) => item.name === offer.memberName);
    const booking: CalendarBooking = {
      id: `wb${Date.now()}`,
      startsAt: offer.startsAt,
      endsAt: offer.endsAt,
      service: entry.service,
      customerFirstName: entry.name.split(' ')[0] ?? entry.name,
      status: 'confirmed',
      staffId: person?.id ?? 'm1',
      staffName: offer.memberName,
      bookedVia: 'link',
    };
    MOCK_CALENDAR_BOOKINGS.push(booking);
    const confirmed: ConfirmedBooking = { code: codeOf(booking.id), startsAt: offer.startsAt, endsAt: offer.endsAt, serviceName: entry.service, memberId: booking.staffId, memberName: offer.memberName, price: offer.price, depositPaid: 0, address: null, visitToken: null };
    const next = { ...store, entries: store.entries.map((item) => (item.id === id ? { ...item, status: 'booked' as const, offer: null, booking: confirmed } : item)) };
    write(next);
    return toEntry(next, find(next, id));
  },

  async skip(id) {
    await wait(400);
    const store = passOn(load(), id);
    write(store);
    return toEntry(store, find(store, id));
  },

  async getDay(date) {
    await wait(350);
    ownerOnly();
    const store = load();
    const line = store.entries.filter((item) => item.date === date && inLine(item));
    return {
      date,
      full: line.length > 0,
      autoOffer: store.autoOffer,
      people: line.map((item, index) => ({
        id: item.id,
        name: item.name,
        service: item.service,
        parts: item.parts,
        memberName: item.memberId ? (MOCK_PEOPLE.find((person) => person.id === item.memberId)?.name ?? null) : null,
        position: index + 1,
        offeredAt: item.offer?.startsAt ?? null,
      })),
      lastFreed: line.some((item) => item.offer) ? store.lastFreed : null,
    };
  },

  async countDays(from, to) {
    await wait(200);
    ownerOnly();
    const counts: Record<string, number> = {};
    for (const entry of load().entries) {
      if (inLine(entry) && entry.date >= from && entry.date <= to) counts[entry.date] = (counts[entry.date] ?? 0) + 1;
    }
    return counts;
  },

  async setAutoOffer(on) {
    await wait(300);
    ownerOnly();
    write({ ...load(), autoOffer: on });
    return on;
  },
};

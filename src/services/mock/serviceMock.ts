// fake service catalogue. off with VITE_USE_MOCK_API=false
//
// starts empty like a new owner; the "Dev only" button on Services fills in the design's four.
// saved in localStorage so Home's setup checklist sees them after a refresh. overlaps are worked
// out from the mock bookings: making Braids longer than 180 min runs into the 1pm booking

import { AuthApiError } from '../authTypes';
import type { HomeBooking } from '../homeTypes';
import type { BookingOverlap, Service, ServiceApi, ServiceDraft } from '../serviceTypes';
import { mockBusinessApi, mockBusinessControls } from './businessMock';
import { MOCK_STAFF_BOOKINGS } from './teamMock';

const KEY = 'glyfa.mock.services';
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const SAMPLES: Service[] = [
  { id: 's1', name: 'Braids', price: 8000, minutes: 180, depositMode: 'required', depositKind: 'fixed', depositValue: 2000, materials: 3000, commissionPercent: 20, bufferMinutes: 10 },
  { id: 's2', name: 'Wig install', price: 12000, minutes: 120, depositMode: 'required', depositKind: 'fixed', depositValue: 3600, materials: 5800, commissionPercent: 13, bufferMinutes: 10 },
  { id: 's3', name: 'Relaxer and trim', price: 4500, minutes: 75, depositMode: 'optional', depositKind: 'percent', depositValue: 20, materials: 1200, commissionPercent: 20, bufferMinutes: 10 },
  { id: 's4', name: 'Wash and style', price: 3000, minutes: 45, depositMode: 'none', depositKind: 'fixed', depositValue: 0, materials: 510, commissionPercent: 0, bufferMinutes: 0 },
];

function read(): Service[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Service[]) : [];
  } catch {
    return [];
  }
}

function write(services: Service[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(services));
  } catch {
    // ignore
  }
}

export const mockServiceControls = {
  fillWithSamples: () => write(SAMPLES),
  clear: () => write([]),
};

/** for Home's setup checklist */
export const mockServiceCount = () => read().length;

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

async function saved(service: Service) {
  const { viewer } = await mockBusinessApi.getProfile();
  return { service: structuredClone(service), savedAt: new Date().toISOString(), actorName: viewer.displayName, actorRole: viewer.role };
}

const allBookings = (): HomeBooking[] => Object.values(MOCK_STAFF_BOOKINGS).flat();

function bookingsOf(service: Service) {
  // today's and later, so the result doesn't depend on the time of day
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  return allBookings().filter((booking) => booking.service === service.name && Date.parse(booking.startsAt) >= startOfToday);
}

function overlapsFor(service: Service, minutes: number): BookingOverlap[] {
  const starts = allBookings().map((booking) => Date.parse(booking.startsAt));
  return bookingsOf(service).flatMap((booking) => {
    const start = Date.parse(booking.startsAt);
    const end = start + minutes * 60_000;
    const next = starts.filter((other) => other > start && other - start < 24 * 3_600_000).sort((a, b) => a - b)[0];
    if (next === undefined || end <= next) return [];
    return [
      {
        bookingId: booking.id,
        startsAt: booking.startsAt,
        customerFirstName: booking.customerFirstName,
        wouldEndAt: new Date(end).toISOString(),
        nextStartsAt: new Date(next).toISOString(),
      },
    ];
  });
}

export const mockServiceApi: ServiceApi = {
  async listServices() {
    await wait(400);
    ownerOnly();
    return structuredClone(read());
  },

  async createService(draft: ServiceDraft) {
    await wait(700);
    ownerOnly();
    const service = { ...draft, name: draft.name.trim(), id: `s${Date.now()}` };
    write([...read(), service]);
    return saved(service);
  },

  async checkChange(id, change) {
    await wait(450);
    ownerOnly();
    const service = read().find((item) => item.id === id);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    return {
      upcoming: bookingsOf(service).length,
      overlaps: change.minutes > service.minutes ? overlapsFor(service, change.minutes) : [],
    };
  },

  async updateService(id, change) {
    await wait(700);
    ownerOnly();
    const services = read();
    const service = services.find((item) => item.id === id);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    const updated = { ...service, ...change };
    write(services.map((item) => (item.id === id ? updated : item)));
    return { ...(await saved(updated)), upcomingKept: bookingsOf(service).length };
  },
};

// starts empty, fillWithSamples adds four. kept in localStorage so Home sees them after reload.
// Braids over 210 min overlaps the 1:30pm booking

import { AuthApiError } from '../authTypes';
import type { HomeBooking } from '../homeTypes';
import type { BookingOverlap, Service, ServiceApi, ServiceDraft, StaffServices } from '../serviceTypes';
import { mockBusinessApi, mockBusinessControls } from './businessMock';
import { mockEarns } from './commissionMock';
import { MOCK_STAFF_BOOKINGS, mockTeamMembers } from './teamMock';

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
  // from midnight, so results don't depend on the time of day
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

// who does what (M-11), by staff member. Chioma starts on Braids and Wash and style,
// Blessing on Wig install and Relaxer and trim. the owner always does everything
const ASSIGN_KEY = 'glyfa.mock.staffServices';
// Blessing does Braids too, so a taken slot can offer someone else (M-15.3a)
const DEFAULT_ASSIGNMENTS: Record<string, string[]> = { m2: ['s1', 's4'], m3: ['s1', 's2', 's3'] };

function readAssignments(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(ASSIGN_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : structuredClone(DEFAULT_ASSIGNMENTS);
  } catch {
    return structuredClone(DEFAULT_ASSIGNMENTS);
  }
}

function staffServicesOf(memberId: string): StaffServices {
  const member = mockTeamMembers().find((item) => item.id === memberId);
  if (!member) throw new AuthApiError('not-found', 'The member is not active in this business');
  const owner = member.role === 'owner';
  const enabledIds = new Set(readAssignments()[memberId] ?? []);
  return {
    member: { id: member.id, name: member.name, role: member.role, title: member.title },
    services: read().map((service) => {
      const enabled = owner || enabledIds.has(service.id);
      // each person's own rate (M-36). the owner earns no commission
      const staffEarns = owner ? 0 : mockEarns(memberId, service.id, service.price);
      return {
        serviceId: service.id,
        name: service.name,
        price: service.price,
        minutes: service.minutes,
        enabled,
        commissionPercent: service.price > 0 ? Math.round((staffEarns / service.price) * 100) : 0,
        staffEarns,
        businessKeeps: service.price - staffEarns,
      };
    }),
  };
}

/** what someone does, for commission and their own profile */
export function mockServicesOf(memberId: string) {
  return read()
    .filter((service) => mockStaffDoes(memberId, service.id))
    .map(({ id, name, price, materials }) => ({ id, name, price, materials }));
}

/** who customers can book for a service (M-11). the owner does everything */
export function mockStaffDoes(memberId: string, serviceId: string): boolean {
  const member = mockTeamMembers().find((item) => item.id === memberId);
  if (!member) return false;
  return member.role === 'owner' || (readAssignments()[memberId] ?? []).includes(serviceId);
}

/** for the customer booking page, which works before the owner adds services */
export function mockServiceCatalog(): Service[] {
  const current = read();
  return structuredClone(current.length ? current : SAMPLES);
}

export const mockServiceApi: ServiceApi = {
  async listServices() {
    await wait(400);
    ownerOnly();
    return structuredClone(read());
  },

  async getService(id) {
    await wait(300);
    ownerOnly();
    const service = read().find((item) => item.id === id);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    return structuredClone(service);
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

  async archiveService(id) {
    await wait(400);
    ownerOnly();
    write(read().filter((item) => item.id !== id));
  },

  async getStaffServices(memberId) {
    await wait(350);
    ownerOnly();
    return staffServicesOf(memberId);
  },

  async setStaffServices(memberId, serviceIds) {
    await wait(500);
    ownerOnly();
    const current = staffServicesOf(memberId);
    if (current.member.role === 'owner') throw new AuthApiError('server', 'The owner always does every service');
    const known = new Set(current.services.map((service) => service.serviceId));
    if (serviceIds.some((id) => !known.has(id))) throw new AuthApiError('server', 'A service is not active in this business');
    const assignments = readAssignments();
    assignments[memberId] = [...new Set(serviceIds)];
    try {
      window.localStorage.setItem(ASSIGN_KEY, JSON.stringify(assignments));
    } catch {
      // the change just won't survive a reload
    }
    return staffServicesOf(memberId);
  },
};

// starts empty, fillWithSamples adds four. kept in localStorage so Home sees them after reload.
// Braids over 210 min overlaps the 1:30pm booking

import { dateKey } from '@/lib/availability';
import { AuthApiError } from '../authTypes';
import type { HomeBooking } from '../homeTypes';
import type { BookingOverlap, ListedService, Service, ServiceApi, ServiceDraft, ServicePause, StaffServices } from '../serviceTypes';
import { mockBusinessApi, mockBusinessControls } from './businessMock';
import { mockEarns } from './commissionMock';
import { MOCK_STAFF_BOOKINGS, mockTeamMembers } from './teamMock';

const KEY = 'glyfa.mock.services';
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const SAMPLES: Service[] = [
  { id: 's1', name: 'Braids', price: 8000, minutes: 180, depositMode: 'required', depositKind: 'fixed', depositValue: 2000, materials: 3000, commissionPercent: 20, bufferMinutes: 10, details: { photos: [], category: 'Hair', description: 'Neat knotless braids, mid-back length. Takes about 3 hours.', included: ['Wash and blow-dry', 'Braiding, any length', 'Edges laid to finish'] } },
  { id: 's2', name: 'Wig install', price: 12000, minutes: 120, depositMode: 'required', depositKind: 'fixed', depositValue: 3600, materials: 5800, commissionPercent: 13, bufferMinutes: 10, details: { photos: [], category: 'Wigs', description: '', included: ['Cornrow base', 'Customising and fitting', 'Style to finish'] } },
  { id: 's3', name: 'Relaxer and trim', price: 4500, minutes: 75, depositMode: 'optional', depositKind: 'percent', depositValue: 20, materials: 1200, commissionPercent: 20, bufferMinutes: 10, details: { photos: [], category: 'Hair', description: '', included: ['Relaxer', 'Trim and treatment'] } },
  { id: 's4', name: 'Wash and style', price: 3000, minutes: 45, depositMode: 'none', depositKind: 'fixed', depositValue: 0, materials: 510, commissionPercent: 0, bufferMinutes: 0, details: { photos: [], category: 'Care', description: '', included: ['Wash and condition', 'Blow-dry and style'] } },
];

interface Stored extends Service {
  pause?: ServicePause | null;
  /** ISO 8601 */
  retiredAt?: string;
}

/** past visits of the samples. anything the owner added was never booked */
const PAST: Record<string, number> = { s1: 48, s2: 21, s3: 17, s4: 30, s5: 12 };
/** this month's visits of the samples */
const MONTH: Record<string, number> = { s1: 38, s2: 22, s3: 15, s4: 11 };

const retiredSample = (): Stored => {
  const date = new Date();
  date.setMonth(date.getMonth() - 2);
  return { id: 's5', name: 'Silk press', price: 6000, minutes: 60, depositMode: 'none', depositKind: 'fixed', depositValue: 0, materials: 900, commissionPercent: 0, bufferMinutes: 10, retiredAt: date.toISOString() };
};

/** retired ones too */
function readAll(): Stored[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Stored[]) : [];
  } catch {
    return [];
  }
}

const read = () => readAll().filter((service) => !service.retiredAt);

/** a pause ends by itself on its day */
const pauseOf = ({ pause }: Stored): ServicePause | null => (pause && pause.until > dateKey(new Date()) ? pause : null);

function patch(id: string, next: (service: Stored) => Stored) {
  const all = readAll();
  if (!all.some((service) => service.id === id)) throw new AuthApiError('not-found', 'Service not found');
  write(all.map((service) => (service.id === id ? next(service) : service)));
}

const withoutState = ({ pause: _pause, retiredAt: _retiredAt, ...service }: Stored): Service => service;

function write(services: Stored[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(services));
  } catch {
    // ignore
  }
}

export const mockServiceControls = {
  fillWithSamples: () => write([...SAMPLES, retiredSample()]),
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

/** every service there has been, for bookings. the samples until the owner adds some */
export function mockServiceCatalog(): Service[] {
  const all = readAll();
  return structuredClone(all.length ? all.map(withoutState) : SAMPLES);
}

/** what the customer booking page shows, which works before the owner adds services. `backOn` = paused */
export function mockOfferedServices(): (Service & { backOn: string | null })[] {
  const offered: Stored[] = readAll().length ? read() : SAMPLES;
  return offered.flatMap((service) => {
    const pause = pauseOf(service);
    return pause && !pause.showBack ? [] : [{ ...structuredClone(withoutState(service)), backOn: pause?.until ?? null }];
  });
}

/** undefined when customers can't book it now */
export const mockBookableService = (id: string) => mockOfferedServices().find((service) => service.id === id && !service.backOn);

export const mockServiceApi: ServiceApi = {
  async listServices() {
    await wait(400);
    ownerOnly();
    return read().map((service): ListedService => ({ ...structuredClone(withoutState(service)), upcoming: bookingsOf(service).length, past: PAST[service.id] ?? 0, monthVisits: MONTH[service.id] ?? 0, pause: pauseOf(service) }));
  },

  async getService(id) {
    await wait(300);
    ownerOnly();
    const service = read().find((item) => item.id === id);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    return structuredClone(withoutState(service));
  },

  async createService(draft: ServiceDraft) {
    await wait(700);
    ownerOnly();
    const service = { ...draft, name: draft.name.trim(), id: `s${Date.now()}` };
    write([...readAll(), service]);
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
    const service = read().find((item) => item.id === id);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    const updated = { ...service, ...change };
    write(readAll().map((item) => (item.id === id ? updated : item)));
    return { ...(await saved(withoutState(updated))), upcomingKept: bookingsOf(service).length };
  },

  async archiveService(id) {
    await wait(400);
    ownerOnly();
    patch(id, (service) => ({ ...service, pause: null, retiredAt: new Date().toISOString() }));
  },

  detailsSupport: { photos: 5, category: true, included: true },

  async listCategories() {
    await wait(200);
    return [...new Set(read().flatMap((service) => (service.details?.category ? [service.details.category] : [])))];
  },

  async saveDetails(id, details) {
    await wait(600);
    ownerOnly();
    if (!read().some((item) => item.id === id)) throw new AuthApiError('not-found', 'Service not found');
    const clean = { ...details, description: details.description.trim(), included: details.included.map((line) => line.trim()).filter(Boolean) };
    patch(id, (service) => ({ ...service, details: clean }));
    return structuredClone(clean);
  },

  canPause: true,
  canRestore: true,
  canDelete: true,

  async listRetired() {
    await wait(400);
    ownerOnly();
    return readAll()
      .flatMap(({ id, name, price, minutes, retiredAt }) => (retiredAt ? [{ id, name, price, minutes, retiredAt, past: PAST[id] ?? 0 }] : []))
      .sort((a, b) => b.retiredAt.localeCompare(a.retiredAt));
  },

  async getEarnings() {
    await wait(300);
    ownerOnly();
    const thisMonth = read().reduce((sum, service) => sum + service.price * (MONTH[service.id] ?? 0), 0);
    return { thisMonth, lastMonth: Math.round(thisMonth / 1.12) };
  },

  async countUpcoming(id) {
    await wait(250);
    ownerOnly();
    const service = read().find((item) => item.id === id);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    return bookingsOf(service).length;
  },

  async pauseService(id, pause) {
    await wait(450);
    ownerOnly();
    patch(id, (service) => ({ ...service, pause }));
  },

  async resumeService(id) {
    await wait(400);
    ownerOnly();
    patch(id, (service) => ({ ...service, pause: null }));
  },

  async restoreService(id) {
    await wait(400);
    ownerOnly();
    patch(id, ({ retiredAt: _retiredAt, ...service }) => service);
  },

  async deleteService(id) {
    await wait(450);
    ownerOnly();
    const service = readAll().find((item) => item.id === id);
    if (!service) throw new AuthApiError('not-found', 'Service not found');
    if ((PAST[id] ?? 0) > 0 || bookingsOf(service).length > 0) throw new AuthApiError('conflict', 'It has been booked');
    write(readAll().filter((item) => item.id !== id));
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

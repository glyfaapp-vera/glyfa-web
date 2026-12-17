// same team, bookings and services as the other mocks. resets on reload.
// the removal itself finishes a few seconds after it starts, whether or not anyone is watching

import { pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { BookingToSort, PastVisit, Removal, RemoveStaffApi, StaffProfile } from '../removeStaffTypes';
import { MOCK_CALENDAR_BOOKINGS, mockAvailabilityOf, removeMockPerson } from './availabilityMock';
import { mockBusinessControls } from './businessMock';
import { mockServicesOf } from './serviceMock';
import { sortBookings, toSort } from './teamHoursMock';
import { dropMockMember, mockPhonesSignedIn, mockTeamMembers } from './teamMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

const PAST_VISITS: Record<string, number> = { m1: 112, m2: 64, m3: 48 };
const CUSTOMERS = ['Kemi', 'Ada', 'Tola', 'Bisi', 'Funke', 'Amaka', 'Halima', 'Yetunde', 'Zainab', 'Ifeoma', 'Bimpe', 'Aisha', 'Tolu', 'Chika', 'Ronke', 'Sade', 'Uche', 'Ngozi', 'Efe', 'Lola', 'Mariam'];
const PAST_SERVICES: Record<string, string[]> = { m3: ['Wig install', 'Relaxer and trim', 'Wig install'] };
const HOURS = [12, 15, 10, 13, 11];

/** one visit every other day, going back from yesterday */
function pastVisits(memberId: string): PastVisit[] {
  const services = PAST_SERVICES[memberId] ?? ['Braids', 'Wash and style', 'Braids'];
  return Array.from({ length: PAST_VISITS[memberId] ?? 0 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - 1 - index * 2);
    date.setHours(HOURS[index % HOURS.length]!, 0, 0, 0);
    return { id: `${memberId}-past-${index}`, startsAt: date.toISOString(), customerFirstName: CUSTOMERS[index % CUSTOMERS.length]!, service: services[index % services.length]! };
  });
}

function upcoming(memberId: string) {
  const now = new Date();
  return MOCK_CALENDAR_BOOKINGS.filter((item) => item.staffId === memberId && item.status !== 'cancelled' && new Date(item.startsAt) >= now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

function staffMember(memberId: string) {
  const member = mockTeamMembers().find((item) => item.id === memberId && item.role === 'staff');
  if (!member) throw new AuthApiError('not-found', 'Staff member not found');
  return member;
}

const toSortFor = (memberId: string): BookingToSort[] => upcoming(memberId).map(toSort);

const SORTED_MS = 900;
const TOLD_MS = 1900;
const REMOVED_MS = 3600;
const removals = new Map<string, { startedAt: number; removal: Removal }>();

/** names outlive the member, their past work stays */
const nameOf = (memberId: string) => removals.get(memberId)?.removal.name ?? staffMember(memberId).name;

function progress(memberId: string): Removal {
  const found = removals.get(memberId);
  if (!found) throw new AuthApiError('not-found', 'No removal for this person');
  const elapsed = Date.now() - found.startedAt;
  return structuredClone({
    ...found.removal,
    bookingsSorted: elapsed >= SORTED_MS,
    customersTold: elapsed >= TOLD_MS,
    removedAt: elapsed >= REMOVED_MS ? found.removal.removedAt : null,
  });
}

export const mockRemoveStaffApi: RemoveStaffApi = {
  canCancelVisits: true,

  async listProfiles() {
    await wait(350);
    ownerOnly();
    return structuredClone(
      mockTeamMembers().map(
        ({ id, name, role, title, phone }): StaffProfile => ({
          id,
          name,
          role,
          title,
          phone,
          services: mockServicesOf(id).map((service) => service.name),
          weekly: mockAvailabilityOf(id)!.weekly,
          upcomingBookings: upcoming(id).length,
          pastVisits: PAST_VISITS[id] ?? 0,
          phonesSignedIn: mockPhonesSignedIn(id),
        }),
      ),
    );
  },

  async getBookingsToSort(memberId) {
    await wait(350);
    ownerOnly();
    staffMember(memberId);
    return toSortFor(memberId);
  },

  async removeStaff(memberId, decisions) {
    await wait(500);
    ownerOnly();
    const { name } = staffMember(memberId);
    const bookings = toSortFor(memberId);
    const sorted = sortBookings(bookings, decisions);
    const phones = mockPhonesSignedIn(memberId);
    const startedAt = Date.now();
    removeMockPerson(memberId);
    dropMockMember(memberId);
    removals.set(memberId, {
      startedAt,
      removal: {
        memberId,
        name,
        outcomes: sorted.map((item, index) => ({ ...item, kind: decisions[bookings[index]!.booking.id]!.kind })),
        bookingsSorted: false,
        customersTold: false,
        messagesFailed: 0,
        phones,
        endsBy: new Date(startedAt + 60_000).toISOString(),
        removedAt: new Date(startedAt + REMOVED_MS).toISOString(),
        pastVisits: PAST_VISITS[memberId] ?? 0,
      },
    });
    return progress(memberId);
  },

  async getRemoval(memberId) {
    await wait(150);
    ownerOnly();
    return progress(memberId);
  },

  async getPastWork(memberId, { page }) {
    await wait(350);
    ownerOnly();
    const name = nameOf(memberId);
    const visits = pastVisits(memberId);
    const counts = new Map<string, number>();
    for (const { service } of visits) counts.set(service, (counts.get(service) ?? 0) + 1);
    const [top] = [...counts].sort((a, b) => b[1] - a[1]);
    return { name, visits: visits.length, customers: new Set(visits.map((visit) => visit.customerFirstName)).size, mostBooked: top?.[0] ?? null, page: pageOf(visits, page) };
  },

  async getAllPastVisits(memberId) {
    await wait(350);
    ownerOnly();
    nameOf(memberId);
    return pastVisits(memberId);
  },
};

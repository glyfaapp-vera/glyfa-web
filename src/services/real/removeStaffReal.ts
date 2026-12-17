// DELETE /business/staff/{staffMemberId} on staging Swagger (business), with what the screens
// show pieced together from the staff, services and calendar routes
//
// TODO(backend): not in the API yet
//   cancelling a visit: a booking can only go to someone else or be asked to rebook
//   past visits and phones signed in, before removing: those tiles are left out
//   past work of someone who left: needs bookings, the screen isn't offered

import { bookingFits } from '@/lib/availability';
import { formatPhoneForDisplay } from '@/lib/phone';
import { firstClash } from '@/lib/slots';
import { AuthApiError } from '../authTypes';
import type { Availability, CalendarBooking, TeamPerson } from '../availabilityTypes';
import { apiRequest } from '../http';
import type { BookingToSort, RemovalDecision, RemovalOutcome, RemoveStaffApi, StaffProfile } from '../removeStaffTypes';
import { call } from './authReal';
import { realAvailabilityApi } from './availabilityReal';
import { readAllPages, type ApiPage } from './readAllPages';
import { readStaffServices, type ApiStaffServices } from './serviceReal';

interface ApiStaffMember {
  id: string;
  phoneNumber: string;
  roleInBusiness?: string | null;
}

interface ApiServiceStaff extends ApiPage {
  staff: { staffMemberId: string; enabled: boolean }[];
}

interface ApiRemoved {
  staffMember: { name: string; deletedAt: string };
  revokedSessionsCount: number;
  notifications: { sentCount: number; failedCount: number };
}

/** it also sends the WhatsApp messages before it answers */
const REMOVE_TIMEOUT_MS = 60_000;

const staffPath = (memberId: string) => `/business/staff/${encodeURIComponent(memberId)}`;

/** the name isn't always known, the number they booked with is */
const customerName = (booking: { customerName?: string | null; customerPhoneNumber: string }) => booking.customerName?.trim().split(/\s+/)[0] || formatPhoneForDisplay(booking.customerPhoneNumber);

/** upcoming bookings with how long each keeps its person busy, soonest first */
function upcomingOf({ staffMember, services }: ApiStaffServices) {
  return services
    .flatMap((service) =>
      (service.upcomingBookings ?? []).map((item) => ({
        serviceId: service.serviceId,
        archived: Boolean(service.archivedAt),
        busyUntil: item.blockedUntil ?? item.endsAt,
        booking: {
          id: item.bookingId,
          startsAt: item.startsAt,
          endsAt: item.endsAt,
          service: service.name,
          customerFirstName: customerName(item),
          // only scheduled bookings come back
          status: 'confirmed',
          staffId: staffMember.id,
          staffName: staffMember.name,
          customerPhone: item.customerPhoneNumber,
        } satisfies CalendarBooking,
      })),
    )
    .sort((a, b) => a.booking.startsAt.localeCompare(b.booking.startsAt));
}

interface Member {
  person: TeamPerson;
  services: ApiStaffServices;
  availability: Availability;
}

async function readMember(person: TeamPerson): Promise<Member> {
  const [services, availability] = await Promise.all([readStaffServices(person.id), realAvailabilityApi.getAvailability(person.id)]);
  return { person, services, availability };
}

/** who does an archived service. it's only in the list of people who still have bookings for it */
async function doersOfArchived(serviceId: string): Promise<Set<string>> {
  const { all } = await readAllPages<ApiServiceStaff, ApiServiceStaff['staff'][number]>(`/business/services/${encodeURIComponent(serviceId)}/staffs`, (page) => page.staff, { includeArchived: 'true' });
  return new Set(all.filter((item) => item.enabled).map((item) => item.staffMemberId));
}

// the backend refuses a taker who doesn't do the service or has another booking then. it doesn't
// look at working hours, breaks or days off, so those are checked here
async function readBookingsToSort(memberId: string): Promise<BookingToSort[]> {
  const leaving = upcomingOf(await readStaffServices(memberId));
  if (leaving.length === 0) return [];

  const people = (await realAvailabilityApi.listPeople()).filter((person) => person.id !== memberId);
  const archivedIds = [...new Set(leaving.filter((item) => item.archived).map((item) => item.serviceId))];
  const [others, archived] = await Promise.all([Promise.all(people.map(readMember)), Promise.all(archivedIds.map(async (id) => [id, await doersOfArchived(id)] as const))]);
  const archivedDoers = new Map(archived);
  const busy = others.flatMap(({ person, services }) => upcomingOf(services).map(({ booking, busyUntil }) => ({ staffId: person.id, startsAt: booking.startsAt, endsAt: busyUntil })));

  return leaving.map(({ booking, serviceId, busyUntil }) => {
    const doers = others.filter(({ person, services }) => archivedDoers.get(serviceId)?.has(person.id) ?? services.services.some((service) => service.serviceId === serviceId && service.enabled));
    const takers = doers
      .filter(({ person, availability }) => bookingFits(availability, booking) && !firstClash({ staffId: person.id, startsAt: booking.startsAt, endsAt: busyUntil }, busy))
      .map(({ person }) => person);
    // staff first, the owner last, like the design
    return { booking, onlyThem: doers.length === 0, takers: [...takers.filter((item) => item.role === 'staff'), ...takers.filter((item) => item.role === 'owner')] };
  });
}

function toApiDecision(bookingId: string, decision: RemovalDecision) {
  if (decision.kind === 'give') return { bookingId, decision: 'reassign', reassignedStaffId: decision.memberId };
  if (decision.kind === 'rebook') return { bookingId, decision: 'ask_to_rebook' };
  throw new AuthApiError('server', 'Visits can’t be cancelled here yet');
}

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realRemoveStaffApi: RemoveStaffApi = {
  canCancelVisits: false,

  listProfiles: () =>
    call(async () => {
      const [people, { all: staff }] = await Promise.all([
        realAvailabilityApi.listPeople(),
        readAllPages<{ staffMembers: ApiStaffMember[] } & ApiPage, ApiStaffMember>('/business/staff', (page) => page.staffMembers, { status: 'ACTIVE' }),
      ]);
      const details = new Map(staff.map((item) => [item.id, item]));
      const members = await Promise.all(people.map(readMember));
      return members.map(({ person, services, availability }): StaffProfile => ({
        ...person,
        title: details.get(person.id)?.roleInBusiness ?? undefined,
        phone: details.get(person.id)?.phoneNumber ?? '',
        services: services.services.filter((service) => service.enabled && !service.archivedAt).map((service) => service.name),
        weekly: availability.weekly,
        upcomingBookings: upcomingOf(services).length,
        pastVisits: null,
        phonesSignedIn: null,
      }));
    }),

  getBookingsToSort: (memberId) => call(() => readBookingsToSort(memberId)),

  removeStaff: (memberId, decisions) =>
    call(
      async () => {
        // read again: a booking could have come in, or someone's time been taken, since they chose
        const bookings = await readBookingsToSort(memberId);
        const outcomes = bookings.map(({ booking, takers }): RemovalOutcome => {
          const decision = decisions[booking.id];
          const takenBy = decision?.kind === 'give' ? (takers.find((person) => person.id === decision.memberId) ?? null) : null;
          if (!decision || (decision.kind === 'give' && !takenBy)) throw new AuthApiError('conflict', 'The bookings changed');
          return { customerFirstName: booking.customerFirstName, kind: decision.kind, takenBy };
        });
        const removed = await apiRequest<ApiRemoved>(staffPath(memberId), {
          method: 'DELETE',
          body: { bookingDecisions: bookings.map(({ booking }) => toApiDecision(booking.id, decisions[booking.id]!)) },
          timeoutMs: REMOVE_TIMEOUT_MS,
        });
        // all done by the time it answers, so there's no progress to follow
        return {
          memberId,
          name: removed.staffMember.name,
          outcomes,
          bookingsSorted: true,
          customersTold: true,
          messagesFailed: removed.notifications.failedCount,
          phones: removed.revokedSessionsCount,
          endsBy: removed.staffMember.deletedAt,
          removedAt: removed.staffMember.deletedAt,
          pastVisits: null,
        };
      },
      { 409: 'conflict' },
    ),

  getRemoval: notYet('Following a removal'),
  getPastWork: notYet('Past work'),
  getAllPastVisits: notYet('Past work'),
};

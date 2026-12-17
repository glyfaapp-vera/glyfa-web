// shapes from staging Swagger at /api/v1/docs (business staff, services and calendar)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { realRemoveStaffApi as api } from './removeStaffReal';

const fetchMock = vi.fn();
let routes: Record<string, (init: RequestInit) => unknown>;

class Failure {
  constructor(readonly status: number) {}
}

// Tuesday 5 January 2027, in the device's own time like the screens read it
const at = (hour: number, minute = 0) => new Date(2027, 0, 5, hour, minute).toISOString();
const clock = (time: string) => `1970-01-01T${time}:00.000Z`;

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const calendar = (id: string, name: string, role: string, { closes = '18:00', daysOff = [] as object[] } = {}) => ({
  businessId: 'b1',
  member: { id, name, role },
  timeZone: 'Africa/Lagos',
  permissions: { canSetDaysOff: false, canSetHours: false },
  weeklyHours: Object.fromEntries(DAYS.map((day) => [day, { enabled: true, openingTime: clock('09:00'), closingTime: clock(closes), breaks: [] }])),
  daysOff,
});

const booking = (bookingId: string, start: number, end: number, over: object = {}) => ({
  bookingId,
  startsAt: at(start),
  endsAt: at(end),
  blockedUntil: at(end, 10),
  timeZone: 'Africa/Lagos',
  customerName: 'Ada Okafor',
  customerPhoneNumber: '+2348035556677',
  ...over,
});
const service = (serviceId: string, enabled: boolean, upcomingBookings: object[] = [], archivedAt: string | null = null) => ({
  serviceId,
  name: serviceId === 'braids' ? 'Braids' : 'Wig install',
  archivedAt,
  price: 8000,
  durationInMinutes: 60,
  enabled,
  staffCommissionPercentage: 0,
  staffEarnings: 0,
  businessKeeps: 8000,
  upcomingBookings,
});
const servicesOf = (id: string, name: string, role: string, services: object[]) => ({ staffMember: { id, name, role }, services, pagination: { totalPages: 1 } });

const SERVICES = (id: string) => `GET /business/services/staff/${id}/services?page=1&limit=100`;
const CALENDAR = (id: string) => `GET /business/calendar/members/${id}`;

beforeEach(() => {
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Ngozi' } });
  const staff = [
    { id: 'blessing', name: 'Blessing', phoneNumber: '+2348044447788', role: 'STAFF', roleInBusiness: 'Stylist', status: 'ACTIVE' },
    { id: 'joy', name: 'Joy', phoneNumber: '+2348033334455', role: 'STAFF', roleInBusiness: null, status: 'ACTIVE' },
  ];
  routes = {
    'GET /business/profile': () => ({ business: { id: 'b1' } }),
    'GET /business/calendar/me?businessId=b1': () => calendar('ngozi', 'Ngozi', 'OWNER'),
    'GET /business/staff': () => ({ staffMembers: staff }),
    'GET /business/staff?page=1&limit=100&status=ACTIVE': () => ({ staffMembers: staff, pagination: { totalPages: 1 } }),
    [CALENDAR('ngozi')]: () => calendar('ngozi', 'Ngozi', 'OWNER'),
    [CALENDAR('joy')]: () => calendar('joy', 'Joy', 'STAFF'),
    [CALENDAR('blessing')]: () => calendar('blessing', 'Blessing', 'STAFF'),
    [SERVICES('ngozi')]: () => servicesOf('ngozi', 'Ngozi', 'OWNER', [service('braids', true)]),
    [SERVICES('joy')]: () => servicesOf('joy', 'Joy', 'STAFF', [service('braids', true)]),
    [SERVICES('blessing')]: () => servicesOf('blessing', 'Blessing', 'STAFF', [service('braids', true, [booking('k2', 14, 15, { customerName: null }), booking('k1', 10, 11)])]),
  };
  fetchMock.mockReset().mockImplementation(async (url: string, init: RequestInit) => {
    const key = `${init.method ?? 'GET'} ${url}`;
    const handler = routes[key];
    if (!handler) throw new Error(`unexpected ${key}`);
    const data = handler(init);
    const status = data instanceof Failure ? data.status : 200;
    return new Response(JSON.stringify({ success: status === 200, message: 'x', data: status === 200 ? data : undefined }), { status });
  });
  vi.stubGlobal('fetch', fetchMock);
});

const takersOf = async () => (await api.getBookingsToSort('blessing')).map(({ booking: { id }, takers }) => [id, takers.map((person) => person.id)]);
const deletes = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit).method === 'DELETE');

describe('profiles', () => {
  it('puts the owner first and leaves out what the backend can’t say', async () => {
    const [owner, blessing] = await api.listProfiles();
    expect(owner).toMatchObject({ id: 'ngozi', role: 'owner' });
    expect(blessing).toMatchObject({ name: 'Blessing', phone: '+2348044447788', title: 'Stylist', services: ['Braids'], upcomingBookings: 2, pastVisits: null, phonesSignedIn: null });
  });
});

describe('who can take a booking', () => {
  it('offers everyone free, staff first, soonest booking first', async () => {
    expect(await takersOf()).toEqual([
      ['k1', ['joy', 'ngozi']],
      ['k2', ['joy', 'ngozi']],
    ]);
  });

  it('shows the number when the customer has no name', async () => {
    const [, second] = await api.getBookingsToSort('blessing');
    expect(second!.booking.customerFirstName).toBe('0803 555 6677');
  });

  it('leaves out someone busy then, counting the time after their own booking', async () => {
    routes[SERVICES('joy')] = () => servicesOf('joy', 'Joy', 'STAFF', [service('braids', true, [booking('j1', 9, 10)])]);
    expect((await takersOf())[0]).toEqual(['k1', ['ngozi']]);
  });

  it('leaves out someone who doesn’t do it, is off that day, or has finished', async () => {
    routes[SERVICES('joy')] = () => servicesOf('joy', 'Joy', 'STAFF', [service('braids', false)]);
    routes[CALENDAR('ngozi')] = () => calendar('ngozi', 'Ngozi', 'OWNER', { closes: '13:00' });
    expect(await takersOf()).toEqual([
      ['k1', ['ngozi']],
      ['k2', []],
    ]);
    routes[CALENDAR('ngozi')] = () => calendar('ngozi', 'Ngozi', 'OWNER', { daysOff: [{ id: 'd1', startDate: '2027-01-05', endDate: '2027-01-05', reason: 'leave' }] });
    expect((await takersOf())[0]).toEqual(['k1', []]);
  });

  it('asks who does a service that was archived', async () => {
    routes[SERVICES('blessing')] = () => servicesOf('blessing', 'Blessing', 'STAFF', [service('wigs', true, [booking('k1', 10, 11)], '2026-12-01T10:00:00.000Z')]);
    routes['GET /business/services/wigs/staffs?page=1&limit=100&includeArchived=true'] = () => ({ staff: [{ staffMemberId: 'joy', enabled: true }, { staffMemberId: 'ngozi', enabled: false }], pagination: { totalPages: 1 } });
    expect(await takersOf()).toEqual([['k1', ['joy']]]);
  });
});

describe('removing', () => {
  const removed = { staffMember: { name: 'Blessing', deletedAt: '2026-12-17T10:42:00.000Z' }, bookingsResolved: 2, revokedSessionsCount: 1, notifications: { sentCount: 1, failedCount: 1, failures: [] } };

  it('sends a decision for every booking and reports messages that failed', async () => {
    let sent: unknown;
    routes['DELETE /business/staff/blessing'] = (init) => {
      sent = JSON.parse(String(init.body));
      return removed;
    };
    const removal = await api.removeStaff('blessing', { k1: { kind: 'give', memberId: 'joy' }, k2: { kind: 'rebook' } });
    expect(sent).toEqual({
      bookingDecisions: [
        { bookingId: 'k1', decision: 'reassign', reassignedStaffId: 'joy' },
        { bookingId: 'k2', decision: 'ask_to_rebook' },
      ],
    });
    expect(removal).toMatchObject({ name: 'Blessing', phones: 1, messagesFailed: 1, removedAt: removed.staffMember.deletedAt });
    expect(removal.outcomes.map(({ kind, takenBy }) => [kind, takenBy?.name ?? null])).toEqual([
      ['give', 'Joy'],
      ['rebook', null],
    ]);
  });

  it('sends an empty list when there are no bookings', async () => {
    let sent: unknown;
    routes[SERVICES('blessing')] = () => servicesOf('blessing', 'Blessing', 'STAFF', [service('braids', true)]);
    routes['DELETE /business/staff/blessing'] = (init) => {
      sent = JSON.parse(String(init.body));
      return removed;
    };
    await api.removeStaff('blessing', {});
    expect(sent).toEqual({ bookingDecisions: [] });
  });

  it('removes nobody when a booking has no decision, or its taker is busy now', async () => {
    await expect(api.removeStaff('blessing', { k1: { kind: 'rebook' } })).rejects.toMatchObject({ code: 'conflict' });
    routes[SERVICES('joy')] = () => servicesOf('joy', 'Joy', 'STAFF', [service('braids', true, [booking('j1', 10, 11)])]);
    await expect(api.removeStaff('blessing', { k1: { kind: 'give', memberId: 'joy' }, k2: { kind: 'rebook' } })).rejects.toMatchObject({ code: 'conflict' });
    expect(deletes()).toHaveLength(0);
  });

  it('never turns a cancel into something else', async () => {
    await expect(api.removeStaff('blessing', { k1: { kind: 'cancel' }, k2: { kind: 'rebook' } })).rejects.toMatchObject({ code: 'server' });
    expect(deletes()).toHaveLength(0);
  });

  it('says when the backend found something newer', async () => {
    routes['DELETE /business/staff/blessing'] = () => new Failure(409);
    await expect(api.removeStaff('blessing', { k1: { kind: 'rebook' }, k2: { kind: 'rebook' } })).rejects.toMatchObject({ code: 'conflict' });
  });
});

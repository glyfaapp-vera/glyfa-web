// shapes from staging Swagger at /api/v1/docs (business-calendar and staff permissions)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import type { HoursChange } from '../teamHoursTypes';
import { realTeamHoursApi as api } from './teamHoursReal';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const clock = (time: string) => `1970-01-01T${time}:00.000Z`;

interface Saved {
  week: Record<string, { enabled: boolean; openingTime?: string; closingTime?: string; breaks?: object[] }>;
  canSetDaysOff: boolean;
}

/** a small backend that keeps what it's sent */
let joy: Saved;
let upcoming: object[];
let refusePermission: boolean;
let puts: number;
const DAYS_OFF = [
  { id: 'd2', startDate: '2099-02-01', endDate: '2099-02-03', reason: 'leave' },
  { id: 'd1', startDate: '2099-01-01', endDate: '2099-01-01', reason: 'sick' },
  { id: 'd0', startDate: '2020-01-01', endDate: '2020-01-02', reason: 'leave' },
];

const calendar = (id: string, name: string, role: string, { week, canSetDaysOff }: Saved) => ({
  member: { id, name, role },
  permissions: { canSetDaysOff, canSetHours: false },
  weeklyHours: week,
  daysOff: id === 'joy' ? DAYS_OFF : [],
});
const openWeek = () => Object.fromEntries(DAYS.map((day) => [day, { enabled: true, openingTime: clock('09:00'), closingTime: clock('18:00'), breaks: [] }]));

beforeEach(() => {
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Ngozi' } });
  joy = { week: openWeek(), canSetDaysOff: false };
  upcoming = [];
  refusePermission = false;
  puts = 0;
  const answer = (key: string, init: RequestInit): [number, unknown] => {
    switch (key) {
      case 'GET /business/profile':
        return [200, { business: { id: 'b1' } }];
      case 'GET /business/calendar/me?businessId=b1':
      case 'GET /business/calendar/members/ngozi':
        return [200, calendar('ngozi', 'Ngozi', 'OWNER', { week: openWeek(), canSetDaysOff: true })];
      case 'GET /business/staff':
        return [200, { staffMembers: [{ id: 'joy', name: 'Joy', role: 'STAFF', roleInBusiness: 'Braider', status: 'ACTIVE' }] }];
      case 'GET /business/calendar/members/joy':
        return [200, calendar('joy', 'Joy', 'STAFF', joy)];
      case 'GET /business/services/staff/joy/services?page=1&limit=100':
        return [200, { staffMember: { id: 'joy', name: 'Joy', role: 'STAFF' }, services: [{ serviceId: 's1', name: 'Braids', enabled: true, upcomingBookings: upcoming }], pagination: { totalPages: 1 } }];
      case 'PUT /business/calendar/members/joy/weekly-hours':
        puts++;
        joy.week = JSON.parse(String(init.body)) as Saved['week'];
        return [200, {}];
      case 'PATCH /business/staff/joy/permissions':
        if (refusePermission) return [500, null];
        joy.canSetDaysOff = (JSON.parse(String(init.body)) as { canSetDaysOff: boolean }).canSetDaysOff;
        return [200, {}];
      default:
        throw new Error(`unexpected ${key}`);
    }
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const [status, data] = answer(`${init.method ?? 'GET'} ${url}`, init);
      return new Response(JSON.stringify({ success: status === 200, message: 'x', data }), { status });
    }),
  );
});

async function closing(day: 'tue', more: Partial<HoursChange> = {}): Promise<HoursChange> {
  const { weekly, breaks, canBlockOwnTime } = (await api.getTeamHours())[1]!;
  return { weekly: { ...weekly, [day]: { ...weekly[day], open: false } }, breaks, canBlockOwnTime, ...more };
}

describe('team hours', () => {
  it('lists the owner first, with time off still to come, earliest first', async () => {
    const [owner, staff] = await api.getTeamHours();
    expect(owner).toMatchObject({ name: 'Ngozi', role: 'owner', canBlockOwnTime: true });
    expect(staff).toMatchObject({ name: 'Joy', title: 'Braider', canBlockOwnTime: false });
    expect(staff!.timeOff.map((item) => item.id)).toEqual(['d1', 'd2']);
  });

  it('saves the week and the permission', async () => {
    const saved = await api.saveHours('joy', await closing('tue', { canBlockOwnTime: true }), {});
    expect(saved.person.weekly.tue.open).toBe(false);
    expect(saved.person.canBlockOwnTime).toBe(true);
    expect(joy.week.tuesday!.enabled).toBe(false);
  });

  it('counts the bookings the new hours leave out', async () => {
    const tuesday = (hour: number) => new Date(2099, 0, 6, hour).toISOString();
    const wednesday = (hour: number) => new Date(2099, 0, 7, hour).toISOString();
    upcoming = [
      { bookingId: 'k1', startsAt: tuesday(10), endsAt: tuesday(11), customerName: 'Ada', customerPhoneNumber: '+2348035556677' },
      { bookingId: 'k2', startsAt: wednesday(10), endsAt: wednesday(11), customerName: 'Tola', customerPhoneNumber: '+2348035556677' },
    ];
    expect((await api.saveHours('joy', await closing('tue'), {})).keptOutside).toBe(1);
  });

  it('puts the week back when the permission can’t be saved', async () => {
    refusePermission = true;
    await expect(api.saveHours('joy', await closing('tue', { canBlockOwnTime: true }), {})).rejects.toMatchObject({ code: 'server' });
    expect(joy.week.tuesday!.enabled).toBe(true);
  });

  it('undoes both, once', async () => {
    const { undoId } = await api.saveHours('joy', await closing('tue', { canBlockOwnTime: true }), {});
    await api.undoHours(undoId);
    expect(joy.week.tuesday!.enabled).toBe(true);
    expect(joy.canSetDaysOff).toBe(false);
    await expect(api.undoHours(undoId)).rejects.toMatchObject({ code: 'not-found' });
  });

  it('won’t undo over something newer', async () => {
    const { undoId } = await api.saveHours('joy', await closing('tue'), {});
    joy.week.monday = { enabled: false, breaks: [] };
    const before = puts;
    await expect(api.undoHours(undoId)).rejects.toMatchObject({ code: 'conflict' });
    expect(puts).toBe(before);
  });
});

// shapes from staging Swagger at /api/v1/docs (business-calendar)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import type { WeeklyHours } from '../availabilityTypes';
import { realAvailabilityApi } from './availabilityReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message });

// the backend keeps times of day in UTC; these tests run in Lagos (UTC+1), so 13:00 there is 12:00Z
const time = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const utc = (h * 60 + m - 60 + 24 * 60) % (24 * 60);
  return `1970-01-01T${String(Math.floor(utc / 60)).padStart(2, '0')}:${String(utc % 60).padStart(2, '0')}:00.000Z`;
};
const open = (from: string, to: string, breaks: unknown[] = []) => ({ enabled: true, openingTime: time(from), closingTime: time(to), breaks });
const closed = { enabled: false, openingTime: null, closingTime: null, breaks: [] };
const lunch = (id: string) => ({ id, name: 'Lunch', startTime: time('13:00'), endTime: time('13:30') });

const chioma = {
  businessId: 'biz-1',
  member: { id: 'sm-2', name: 'Chioma', role: 'STAFF' },
  timeZone: 'Africa/Lagos',
  permissions: { canSetDaysOff: false, canSetHours: false },
  weeklyHours: {
    monday: open('09:00', '18:00', [lunch('br-1')]),
    tuesday: open('09:00', '18:00', [lunch('br-2')]),
    wednesday: open('09:00', '18:00'),
    thursday: open('09:00', '18:00'),
    friday: open('09:00', '18:00'),
    saturday: open('10:00', '16:00'),
    sunday: closed,
  },
  daysOff: [{ id: 'off-1', startDate: '2026-12-20', endDate: '2026-12-22', reason: 'leave', createdAt: '2026-12-10T10:00:00.000Z' }],
};

const conflicts = { bookings: [{ bookingId: 'bk-1', serviceName: 'Braids', startsAt: '2026-12-24T09:00:00.000Z', endsAt: '2026-12-24T12:00:00.000Z' }], meta: { count: 1 } };

let fetchMock: ReturnType<typeof vi.fn>;
let routes: Record<string, () => Response>;

beforeEach(() => {
  routes = {};
  fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    const handler = routes[`${init.method ?? 'GET'} ${url}`];
    if (!handler) throw new Error(`unexpected ${init.method} ${url}`);
    return handler();
  });
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } });
  routes['GET /business/calendar/members/sm-2'] = () => ok(chioma);
});

const bodyOf = (method: string, url: string) => {
  const call = fetchMock.mock.calls.find(([u, init]) => u === url && (init as RequestInit).method === method);
  return call ? (JSON.parse(String((call[1] as RequestInit).body)) as Record<string, unknown>) : undefined;
};

describe('people', () => {
  it('puts the owner first, then active staff only', async () => {
    routes['GET /business/profile'] = () => ok({ business: { id: 'biz-1' } });
    routes['GET /business/calendar/me?businessId=biz-1'] = () => ok({ ...chioma, member: { id: 'own-1', name: 'Amina', role: 'OWNER' } });
    routes['GET /business/staff'] = () =>
      ok({
        staffMembers: [
          { id: 'sm-2', name: 'Chioma', role: 'STAFF', status: 'ACTIVE' },
          { id: 'sm-3', name: 'Tunde', role: 'STAFF', status: 'PENDING' },
          { id: 'sm-4', name: 'Bisi', role: 'STAFF', status: 'EXPIRED' },
        ],
      });
    await expect(realAvailabilityApi.listPeople()).resolves.toEqual([
      { id: 'own-1', name: 'Amina', role: 'owner' },
      { id: 'sm-2', name: 'Chioma', role: 'staff' },
    ]);
  });
});

describe('reading a calendar', () => {
  it('turns the backend week into the screen shape, one break across the days it repeats on', async () => {
    await expect(realAvailabilityApi.getAvailability('sm-2')).resolves.toEqual({
      memberId: 'sm-2',
      weekly: {
        mon: { open: true, start: '09:00', end: '18:00' },
        tue: { open: true, start: '09:00', end: '18:00' },
        wed: { open: true, start: '09:00', end: '18:00' },
        thu: { open: true, start: '09:00', end: '18:00' },
        fri: { open: true, start: '09:00', end: '18:00' },
        sat: { open: true, start: '10:00', end: '16:00' },
        sun: { open: false, start: '09:00', end: '18:00' },
      },
      breaks: [{ id: 'br-1', label: 'Lunch', start: '13:00', end: '13:30', days: ['mon', 'tue'] }],
      daysOff: [{ id: 'off-1', from: '2026-12-20', to: '2026-12-22', reason: 'leave' }],
    });
  });

  it('passes on the refusal for someone not in the business', async () => {
    routes['GET /business/calendar/members/sm-9'] = () => fail(404, 'The business member was not found.');
    await expect(realAvailabilityApi.getAvailability('sm-9')).rejects.toBeInstanceOf(AuthApiError);
  });
});

const week: WeeklyHours = {
  mon: { open: true, start: '08:00', end: '17:00' },
  tue: { open: true, start: '08:00', end: '17:00' },
  wed: { open: false, start: '09:00', end: '18:00' },
  thu: { open: true, start: '08:00', end: '17:00' },
  fri: { open: true, start: '08:00', end: '17:00' },
  sat: { open: false, start: '09:00', end: '18:00' },
  sun: { open: false, start: '09:00', end: '18:00' },
};

describe('hours and breaks', () => {
  beforeEach(() => {
    routes['PUT /business/calendar/members/sm-2/weekly-hours'] = () => ok(chioma);
  });

  it('replaces all seven days, each with its own breaks', async () => {
    const breaks = [{ id: 'br-1', label: 'Lunch', start: '12:00', end: '12:45', days: ['mon' as const, 'wed' as const] }];
    await realAvailabilityApi.applyChange('sm-2', { kind: 'weekly', weekly: week, breaks }, 'keep');
    const body = bodyOf('PUT', '/business/calendar/members/sm-2/weekly-hours');
    expect(body).toMatchObject({
      monday: { enabled: true, openingTime: time('08:00'), closingTime: time('17:00'), breaks: [{ name: 'Lunch', startTime: time('12:00'), endTime: time('12:45') }] },
      tuesday: { enabled: true, breaks: [] },
      // closed, so the break isn't sent for it
      wednesday: { enabled: false, breaks: [] },
      sunday: { enabled: false, breaks: [] },
    });
    expect(Object.keys(body ?? {})).toHaveLength(7);
  });

  it('keeps the hours as they are when only the breaks change', async () => {
    const breaks = [{ id: 'new', label: 'Prayer', start: '15:00', end: '15:15', days: ['fri' as const] }];
    await realAvailabilityApi.applyChange('sm-2', { kind: 'breaks', breaks }, 'keep');
    expect(bodyOf('PUT', '/business/calendar/members/sm-2/weekly-hours')).toMatchObject({
      monday: { enabled: true, openingTime: time('09:00'), closingTime: time('18:00'), breaks: [] },
      friday: { enabled: true, breaks: [{ name: 'Prayer', startTime: time('15:00'), endTime: time('15:15') }] },
      sunday: { enabled: false, breaks: [] },
    });
  });

  it('has no booking clashes to preview', async () => {
    await expect(realAvailabilityApi.checkChange('sm-2', { kind: 'weekly', weekly: week, breaks: [] })).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('days off', () => {
  const dayOff = { kind: 'days-off' as const, from: '2026-12-24', to: '2026-12-26', reason: 'sick' as const };
  const conflictsUrl = 'GET /business/calendar/members/sm-2/days-off/conflicts?startDate=2026-12-24&endDate=2026-12-26';

  beforeEach(() => {
    routes[conflictsUrl] = () => ok(conflicts);
    routes['GET /business/services/staff/sm-2/services?page=1&limit=100'] = () =>
      ok({
        staffMember: { id: 'sm-2', name: 'Chioma', role: 'STAFF' },
        services: [{ serviceId: 's1', name: 'Braids', enabled: true, upcomingBookings: [{ bookingId: 'bk-1', startsAt: '2026-12-24T09:00:00.000Z', endsAt: '2026-12-24T12:00:00.000Z', customerName: 'Ada Okafor', customerPhoneNumber: '+2348035556677' }] }],
        pagination: { totalPages: 1 },
      });
    routes['POST /business/calendar/members/sm-2/days-off'] = () => ok({ dayOff: {}, notifications: { sentCount: 1, failedCount: 0, failures: [] } });
  });

  it('previews the bookings in the way', async () => {
    await expect(realAvailabilityApi.checkChange('sm-2', dayOff)).resolves.toEqual([
      {
        id: 'bk-1',
        startsAt: '2026-12-24T09:00:00.000Z',
        endsAt: '2026-12-24T12:00:00.000Z',
        service: 'Braids',
        customerFirstName: 'Ada',
        status: 'confirmed',
        staffId: 'sm-2',
        staffName: 'Chioma',
      },
    ]);
  });

  it('sends the choice made for every booking in the way', async () => {
    await realAvailabilityApi.applyChange('sm-2', dayOff, 'ask-to-rebook');
    expect(bodyOf('POST', '/business/calendar/members/sm-2/days-off')).toEqual({
      startDate: '2026-12-24',
      endDate: '2026-12-26',
      reason: 'sick',
      bookingDecisions: [{ bookingId: 'bk-1', decision: 'ask_to_rebook' }],
    });
  });

  it('sends a reason the backend takes', async () => {
    await realAvailabilityApi.applyChange('sm-2', { ...dayOff, reason: 'personal' }, 'keep');
    expect(bodyOf('POST', '/business/calendar/members/sm-2/days-off')).toMatchObject({ reason: 'other' });
  });

  it('keeps the bookings when asked to', async () => {
    const applied = await realAvailabilityApi.applyChange('sm-2', dayOff, 'keep');
    expect(bodyOf('POST', '/business/calendar/members/sm-2/days-off')).toMatchObject({ bookingDecisions: [{ bookingId: 'bk-1', decision: 'keep' }] });
    expect(applied.rebookAsked).toEqual([]);
  });

  it('passes on the refusal when the bookings changed since the preview', async () => {
    routes['POST /business/calendar/members/sm-2/days-off'] = () => fail(409, 'Bookings or calendar settings changed since preview');
    await expect(realAvailabilityApi.applyChange('sm-2', dayOff, 'keep')).rejects.toBeInstanceOf(AuthApiError);
  });
});

describe('calendar bookings', () => {
  const booking = (id: string, startsAt: string, endsAt: string, extra: Record<string, unknown> = {}) => ({
    eventId: `booking:${id}`,
    type: 'booking',
    allDay: false,
    bookingId: id,
    memberId: 'sm-2',
    memberName: 'Chioma Okafor',
    memberRole: 'STAFF',
    startsAt,
    endsAt,
    blockedUntil: endsAt.replace(':00:00.000Z', ':15:00.000Z'),
    status: 'scheduled',
    serviceId: 'svc-1',
    serviceName: 'Braids',
    customerName: 'Ada Okafor',
    customerPhoneNumber: '+2348035550142',
    ...extra,
  });
  const lunchBreak = { eventId: 'break:br-1:2026-12-21', type: 'break', allDay: false, memberId: 'sm-2', memberName: 'Chioma Okafor', startsAt: '2026-12-21T12:00:00.000Z', endsAt: '2026-12-21T12:30:00.000Z', breakId: 'br-1', name: 'Lunch' };
  const calendar = (events: unknown[]) => () => ok({ businessId: 'biz-1', from: '', to: '', summary: [], events });

  it('reads the week a day either side and keeps the bookings that start on its days', async () => {
    routes['GET /business/calendar?from=2026-12-20&to=2026-12-28&memberId=sm-2'] = calendar([
      // 23:30Z on the 20th is 00:30 on the 21st in Lagos
      booking('bk-1', '2026-12-20T23:30:00.000Z', '2026-12-21T01:00:00.000Z', { status: 'completed' }),
      booking('bk-0', '2026-12-20T09:00:00.000Z', '2026-12-20T10:00:00.000Z'),
      lunchBreak,
      booking('bk-2', '2026-12-22T09:00:00.000Z', '2026-12-22T10:00:00.000Z', { customerName: null, customerPhoneNumber: null }),
    ]);
    const list = await realAvailabilityApi.getBookings('2026-12-21', '2026-12-27', 'sm-2');
    expect(list.map((item) => item.id)).toEqual(['bk-1', 'bk-2']);
    expect(list[0]).toEqual({
      id: 'bk-1',
      startsAt: '2026-12-20T23:30:00.000Z',
      endsAt: '2026-12-21T01:00:00.000Z',
      service: 'Braids',
      customerFirstName: 'Ada',
      status: 'confirmed',
      staffId: 'sm-2',
      staffName: 'Chioma Okafor',
      customerPhone: '+2348035550142',
    });
    expect(list[1]).toMatchObject({ customerFirstName: '', customerPhone: null });
  });

  it('reads everyone when no one is picked, in pieces of 31 days', async () => {
    routes['GET /business/calendar?from=2026-12-31&to=2027-01-30'] = calendar([booking('bk-3', '2027-01-10T09:00:00.000Z', '2027-01-10T10:00:00.000Z')]);
    routes['GET /business/calendar?from=2027-01-31&to=2027-02-02'] = calendar([booking('bk-4', '2027-02-01T09:00:00.000Z', '2027-02-01T10:00:00.000Z')]);
    const list = await realAvailabilityApi.getBookings('2027-01-01', '2027-02-01', null);
    expect(list.map((item) => item.id)).toEqual(['bk-3', 'bk-4']);
  });

  it('keeps the time after a booking free of new starts', async () => {
    // Monday 4 January: 09:00 to 18:00. a 10:00–11:00 booking keeps until 11:15 busy, so 11:00 isn't offered
    routes['GET /business/calendar?from=2027-01-03&to=2027-01-05&memberId=sm-2'] = calendar([booking('bk-5', '2027-01-04T09:00:00.000Z', '2027-01-04T10:00:00.000Z')]);
    const times = await realAvailabilityApi.getOpenTimes('sm-2', '2027-01-04');
    expect(times).toContain('09:30');
    expect(times).not.toContain('10:30');
    expect(times).not.toContain('11:00');
    expect(times).toContain('11:30');
  });
});

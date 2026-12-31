// a visit opened from GET /business/calendar (staging Swagger, business-calendar)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import { findEvent, rememberEvents } from './calendarEvents';
import { realVisitApi } from './visitReal';

const ok = (data: unknown) => new Response(JSON.stringify({ success: true, message: 'ok', data }), { status: 200 });
const fetchMock = vi.fn();
let routes: Record<string, () => unknown> = {};

const event = (over: object = {}) => ({
  eventId: 'booking:b1',
  type: 'booking',
  bookingId: 'b1',
  memberId: 'sm-2',
  memberName: 'Chioma',
  startsAt: '2027-01-20T09:00:00.000Z',
  endsAt: '2027-01-20T10:30:00.000Z',
  blockedUntil: '2027-01-20T10:45:00.000Z',
  status: 'scheduled',
  serviceId: 'svc-1',
  serviceName: 'Deep clean',
  customerName: 'Ada Okafor',
  customerPhoneNumber: '+2348035550142',
  ...over,
});

beforeEach(() => {
  sessionStorage.clear();
  routes = {};
  writeStoredSession({ token: 'access-1', refreshToken: 'refresh-1', user: { displayName: 'Ngozi' } } as Parameters<typeof writeStoredSession>[0]);
  fetchMock.mockReset().mockImplementation(async (url: string) => {
    const key = url.slice(url.indexOf('/business'));
    const handler = routes[key];
    if (!handler) throw new Error(`unexpected ${key}`);
    return ok(handler());
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('opening a visit', () => {
  it('builds it from the booking the calendar read, with the customer and the price now', async () => {
    rememberEvents([event(), { eventId: 'break:x', type: 'break', memberId: 'sm-2', memberName: 'Chioma' }]);
    routes['/business/customers?page=1&limit=10&search=%2B2348035550142'] = () => ({ customers: [{ id: 'c1', name: 'Ada Okafor', phoneNumber: '+2348035550142' }] });
    routes['/business/customers/c1'] = () => ({ id: 'c1', name: 'Ada Okafor', phoneNumber: '+2348035550142', visitCount: 3, summary: { visitCount: 4, averageGapDays: 42 } });
    routes['/business/services/svc-1'] = () => ({ price: 15000, archivedAt: null });
    expect(await realVisitApi.getVisit('b1')).toEqual({
      id: 'b1',
      startsAt: '2027-01-20T09:00:00.000Z',
      endsAt: '2027-01-20T10:30:00.000Z',
      service: 'Deep clean',
      price: 15000,
      minutes: 90,
      staffId: 'sm-2',
      staffName: 'Chioma',
      customer: { id: 'c1', name: 'Ada Okafor', phone: '+2348035550142', visits: 4, missed: null, usualGapDays: 42 },
      bookedVia: null,
      status: 'confirmed',
      marks: null,
      move: null,
      waiting: null,
      cancelled: null,
      job: null,
    });
  });

  it('still opens when the customer and price cannot be read', async () => {
    rememberEvents([event({ status: 'completed' })]);
    routes['/business/customers?page=1&limit=10&search=%2B2348035550142'] = () => ({ customers: [] });
    routes['/business/services/svc-1'] = () => ({ price: 15000, archivedAt: '2027-01-01T00:00:00.000Z' });
    const visit = await realVisitApi.getVisit('b1');
    expect(visit.customer).toEqual({ id: null, name: 'Ada Okafor', phone: '+2348035550142', visits: null, missed: null, usualGapDays: null });
    expect(visit.price).toBeNull();
    expect(visit.marks).toEqual({ arrivedAt: null, doneAt: '2027-01-20T10:30:00.000Z', noShowAt: null });
  });

  it('looks a month either side when this tab has not read it, then says it is not there', async () => {
    const asked: string[] = [];
    fetchMock.mockImplementation(async (url: string) => {
      asked.push(url.slice(url.indexOf('?')));
      return ok({ events: [] });
    });
    await expect(realVisitApi.getVisit('b1')).rejects.toEqual(new AuthApiError('not-found', 'Visit not found'));
    expect(asked).toHaveLength(3);
  });

  it('finds one that was read before and remembers what it reads', async () => {
    let reads = 0;
    fetchMock.mockImplementation(async () => {
      reads += 1;
      return ok({ events: [event()] });
    });
    const now = new Date('2027-01-10T12:00:00.000Z');
    expect((await findEvent('b1', now))?.bookingId).toBe('b1');
    expect((await findEvent('b1', now))?.bookingId).toBe('b1');
    expect(reads).toBe(1);
  });

  it('leaves out what the backend cannot do yet', async () => {
    expect(realVisitApi.support.manage).toBe(false);
    await expect(realVisitApi.cancelVisit('b1', 'customer', false)).rejects.toBeInstanceOf(AuthApiError);
  });
});

// shapes from staging on 2026-12-30: GET /activity/business/{businessId}

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { NO_FILTER } from '../activityTypes';
import { realActivityApi, summaryOf, toEntry, type ApiActivity } from './activityReal';

vi.mock('../businessApi', () => ({
  businessApi: { getProfile: vi.fn(async () => ({ viewer: { displayName: 'pbc', role: 'owner' }, profile: { name: 'Acetekh' } })) },
}));

const booked: ApiActivity = {
  id: 'a1',
  eventType: 'booking_created',
  category: 'bookings',
  message: 'Live Test booked Consultation',
  actor: { id: 'u9', type: 'customer', memberId: null, name: 'Live Test', profilePicture: null },
  subject: { id: 'b1', type: 'booking', name: 'Consultation', profilePicture: null },
  details: { serviceName: 'Consultation', amountKobo: 500000, depositKobo: 0 },
  changes: [],
  refusedFor: null,
  refusalReason: null,
  occurredAt: '2026-12-30T12:04:47.268Z',
};
const consent: ApiActivity = {
  id: 'a2',
  eventType: 'customer_consent_updated',
  category: 'customers',
  message: 'You changed andy’s message choices',
  actor: { id: 'u1', type: 'user', memberId: null, name: 'pbc', profilePicture: null },
  subject: { id: 'c1', type: 'customer', name: 'andy', profilePicture: null },
  details: { agreedToMarketing: false, method: 'in_chat' },
  changes: [{ field: 'agreedToMarketing', label: 'Offers and news', before: true, after: false }],
  refusedFor: null,
  refusalReason: null,
  occurredAt: '2026-12-30T11:57:17.662Z',
};
const paid: ApiActivity = { ...booked, id: 'a3', eventType: 'payment_recorded', category: 'money', message: 'Chioma marked Ada paid ₦8,000', actor: { id: 'u2', type: 'user', memberId: 'm2', name: 'Chioma' }, details: { amountKobo: 800000 } };
const refused: ApiActivity = { ...consent, id: 'a4', eventType: 'refused', category: 'customers', message: 'Chioma tried to see Ada’s number', actor: { id: 'u2', type: 'user', memberId: 'm2', name: 'Chioma' }, changes: [], refusedFor: 'customer_phone_number', refusalReason: 'Staff can’t see customer phone numbers in this business.' };

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const page = (activities: ApiActivity[]) => ok({ activities, pagination: { page: 1, limit: 20, total: activities.length, totalPages: 1 } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(async (url: string) => (url.includes('/business/profile') ? ok({ business: { id: 'biz-1' } }) : page([booked, consent])));
  vi.stubGlobal('fetch', fetchMock);
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'pbc' } });
});
const urls = () => fetchMock.mock.calls.map(([url]) => String(url));

describe('activity entries', () => {
  it('reads what was done after the name, and "You" as the person asking', () => {
    expect(summaryOf(booked)).toBe('booked Consultation');
    expect(summaryOf(consent)).toBe('changed andy’s message choices');
  });

  it('marks who did it, and what changed', () => {
    expect(toEntry(booked)).toMatchObject({ kind: 'change', actorName: 'Live Test', actorRole: 'customer', area: 'bookings', subject: 'Consultation' });
    expect(toEntry(consent)).toMatchObject({ actorRole: 'owner', area: 'bookings', label: 'Customers', headline: 'Offers and news', before: 'On', after: 'Off' });
    expect(toEntry(paid)).toMatchObject({ actorRole: 'staff', area: 'money', amount: 8000 });
  });

  it('shows a refusal with why, and the setting that would allow it', () => {
    expect(toEntry(refused)).toMatchObject({ kind: 'refused', reason: 'staff can’t see customers’ numbers', reasonLong: 'Staff can’t see customer phone numbers in this business.', fix: { to: '/app/team/permissions' } });
  });
});

describe('the activity log', () => {
  it('lists the business’s activity a page at a time, with filters', async () => {
    const list = await realActivityApi.listActivity({ page: 1, query: NO_FILTER });
    expect(urls().some((url) => url.includes('/activity/business/biz-1?page=1&limit=20'))).toBe(true);
    expect(list).toMatchObject({ page: 1, totalPages: 1, total: 2, amount: 0 });
    expect(list.items.map((item) => item.id)).toEqual(['a1', 'a2']);

    await realActivityApi.listPeople();
    await realActivityApi.listActivity({ page: 1, query: { ...NO_FILTER, area: 'bookings', who: 'pbc', refusedOnly: true } });
    const filtered = urls().at(-1)!;
    expect(filtered).toContain('category=bookings');
    expect(filtered).toContain('actorId=u1');
    expect(filtered).toContain('refusedOnly=true');
  });

  it('adds up what came in for the money tab', async () => {
    fetchMock.mockImplementation(async (url: string) => (url.includes('/business/profile') ? ok({ business: { id: 'biz-1' } }) : page([paid, { ...paid, id: 'a5' }])));
    expect((await realActivityApi.listActivity({ page: 1, query: { ...NO_FILTER, area: 'money' } })).amount).toBe(16000);
  });

  it('opens an entry from the list it came in, and counts the week', async () => {
    await realActivityApi.listActivity({ page: 1, query: NO_FILTER });
    expect(await realActivityApi.getEntry('a2')).toMatchObject({ summary: 'changed andy’s message choices' });
    fetchMock.mockImplementation(async (url: string) => (url.includes('/business/profile') ? ok({ business: { id: 'biz-1' } }) : page([booked, consent, refused])));
    const week = await realActivityApi.getWeek();
    expect(week.days.reduce((sum, count) => sum + count, 0)).toBe(3);
    expect(week).toMatchObject({ refused: 1, active: 2 });
    expect(urls().at(-1)).toContain('from=');
  });

  it('lists the people who appear, not customers', async () => {
    expect(await realActivityApi.listPeople()).toContain('pbc');
    expect(await realActivityApi.listPeople()).not.toContain('Live Test');
  });
});

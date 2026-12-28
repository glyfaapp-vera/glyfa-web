// shapes from staging Swagger at /api/v1/docs

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_HOURS } from '@/flows/profile/profileRules';
import { writeStoredSession } from '@/session/sessionStore';
import { fromApiTime, realBusinessApi, toApiHours, toApiTime } from './businessReal';
import { resetTradesCache } from './trades';

const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, message: 'ok', data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  resetTradesCache();
});

const business = {
  id: 'b1',
  businessName: 'Amina Home Care',
  slug: 'amina-home-care',
  trade: { id: 't-others', name: 'Others', slug: 'others' },
  alternateTrade: 'Hairdresser',
  location: { state: 'Lagos', country: 'Nigeria' },
  openingHours: {
    monday: { enabled: true, openingTime: '1970-01-01T08:00:00.000Z', closingTime: '1970-01-01T16:30:00.000Z' },
    tuesday: { enabled: false, openingTime: null, closingTime: null },
  },
  logo: 'https://res.cloudinary.com/x/logo.webp',
};

describe('real business profile', () => {
  it('reads the profile into the screens’ shape', async () => {
    fetchMock.mockResolvedValue(ok({ business, completeness: {} }));
    const { profile, viewer } = await realBusinessApi.getProfile();
    expect(profile.name).toBe('Amina Home Care');
    // 'others' trade shows alternateTrade
    expect(profile.trade).toBe('Hairdresser');
    // the state from sign-up counts as the location, as in the backend's completeness
    expect(profile.location).toEqual({ area: 'Lagos', landmark: '', fromSignUp: true });
    expect(profile.hours?.mon).toEqual({ open: true, opens: '09:00', closes: '17:30' });
    expect(profile.hours?.tue.open).toBe(false);
    expect(profile.logo).toEqual({ kind: 'photo', fileId: business.logo, url: business.logo });
    expect(viewer.role).toBe('owner');
  });

  it('reads the profile area and landmark', async () => {
    fetchMock.mockResolvedValue(ok({ business: { ...business, location: { state: 'Lagos', city: 'Ikeja', landmark: 'By the library' } } }));
    expect((await realBusinessApi.getProfile()).profile.location).toEqual({ area: 'Ikeja', landmark: 'By the library' });
  });

  it('shows a listed trade by its name', async () => {
    fetchMock.mockResolvedValue(ok({ business: { ...business, trade: { id: 't', name: 'Plumbing', slug: 'plumbing' } } }));
    expect((await realBusinessApi.getProfile()).profile.trade).toBe('Plumbing');
  });

  it('shows the owner’s own trade when no listed trade is set', async () => {
    fetchMock.mockResolvedValue(ok({ business: { ...business, trade: null, alternateTrade: 'IT support' } }));
    expect((await realBusinessApi.getProfile()).profile.trade).toBe('IT support');
  });

  it('an unlisted trade is saved as the owner’s words only', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(url === '/services' ? ok([{ id: 't-plumbing', name: 'Plumbing', slug: 'plumbing', description: '' }]) : ok({ business })),
    );
    await realBusinessApi.saveProfile({ name: null, trade: 'IT support', location: null, hours: null, logo: null });
    const [, init] = (fetchMock.mock.calls as [string, RequestInit][]).at(-1)!;
    expect(JSON.parse(String(init.body))).toEqual({ alternateTrade: 'IT support' });
  });

  // the backend keeps times of day in UTC; the tests run in Lagos, UTC+1
  it('times go as UTC 1970 dates and come back in the device’s time', () => {
    expect(toApiTime('09:00')).toBe('1970-01-01T08:00:00.000Z');
    expect(fromApiTime('1970-01-01T18:45:00.000Z')).toBe('19:45');
    expect(toApiTime('00:30')).toBe('1970-01-01T23:30:00.000Z');
    expect(fromApiTime(toApiTime('17:15'))).toBe('17:15');
    const api = toApiHours(DEFAULT_HOURS);
    expect(Object.keys(api)).toEqual(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
    expect(api.sunday).toEqual({ enabled: false });
  });

  it('publishing saves each section the backend has', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(url === '/services' ? ok([{ id: 't-plumbing', name: 'Plumbing', slug: 'plumbing', description: '' }]) : ok({ business })),
    );
    await realBusinessApi.saveProfile({
      name: 'Amina Home Care',
      trade: 'Plumbing',
      location: { area: 'Ikeja', landmark: 'By the library' },
      hours: DEFAULT_HOURS,
      logo: { kind: 'initials' },
    });
    const calls = (fetchMock.mock.calls as [string, RequestInit][]).map(([url, init]) => [
      init.method ?? 'GET',
      url,
      init.body ? (JSON.parse(String(init.body)) as unknown) : null,
    ]);
    expect(calls).toEqual([
      ['GET', '/services', null],
      ['PATCH', '/business/profile', { businessName: 'Amina Home Care', trade: 't-plumbing' }],
      ['PATCH', '/business/location', { city: 'Ikeja', landmark: 'By the library' }],
      ['PUT', '/business/opening-hours', toApiHours(DEFAULT_HOURS)],
    ]);
  });
});

describe('real business profile history', () => {
  it('keeps the sign-up state as it is when saving other fields', async () => {
    fetchMock.mockResolvedValue(ok({ business }));
    await realBusinessApi.saveProfile({
      name: 'Amina Home Care',
      trade: null,
      location: { area: 'Lagos', landmark: '', fromSignUp: true },
      hours: null,
      logo: null,
    });
    const paths = fetchMock.mock.calls.map(([url]) => url as string);
    expect(paths).toContain('/business/profile');
    expect(paths).not.toContain('/business/location');
  });

  it('reads changes newest first, as the owner’s, with set or changed', async () => {
    writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } });
    // rows as staging returned them for a new account, plus a later change
    fetchMock.mockResolvedValue(
      ok({
        history: [
          { id: 'h4', actorId: 'u1', field: 'openingHours', action: 'opening_hours_changed', beforeValue: {}, afterValue: {}, createdAt: '2026-12-08T10:00:00.000Z' },
          { id: 'h3', actorId: 'u1', field: 'location', action: 'location_set', beforeValue: null, afterValue: { state: 'Lagos' }, createdAt: '2026-12-05T15:26:00.000Z' },
          { id: 'h2', actorId: 'u1', field: 'trade', action: 'trade_selected', beforeValue: null, afterValue: 't1', createdAt: '2026-12-05T15:26:00.000Z' },
          { id: 'h1', actorId: 'u1', field: 'businessName', action: 'business_name_set', beforeValue: null, afterValue: 'Acetekh', createdAt: '2026-12-05T15:26:00.000Z' },
          { id: 'h0', actorId: 'u1', field: 'bookingSlug', action: 'booking_slug_changed', beforeValue: 'a', afterValue: 'b', createdAt: '2026-12-04T15:26:00.000Z' },
        ],
        pagination: { page: 2, limit: 10, total: 15, totalPages: 2 },
      }),
    );

    const page = await realBusinessApi.getProfileHistory({ page: 2 });

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/business/history?page=2&limit=10');
    expect(page).toMatchObject({ page: 2, totalPages: 2, total: 15 });
    expect(page.items.map((item) => item.summary)).toEqual([
      'Opening hours changed',
      'Location set',
      'Trade set',
      'Business name set',
      'Booking slug changed',
    ]);
    expect(page.items[0]).toEqual({ id: 'h4', summary: 'Opening hours changed', actorName: 'Amina', actorRole: 'owner', at: '2026-12-08T10:00:00.000Z' });
  });

  it('an empty history still has one page', async () => {
    fetchMock.mockResolvedValue(ok({ history: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } }));
    expect(await realBusinessApi.getProfileHistory({ page: 1 })).toEqual({ items: [], page: 1, totalPages: 1, total: 0 });
  });
});

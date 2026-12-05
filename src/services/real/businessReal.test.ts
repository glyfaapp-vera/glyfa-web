// shapes from staging Swagger at /api/v1/docs

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_HOURS } from '@/flows/profile/profileRules';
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
    monday: { enabled: true, openingTime: '1970-01-01T09:00:00.000Z', closingTime: '1970-01-01T17:30:00.000Z' },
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
    // sign-up alone doesn't set a location
    expect(profile.location).toBeNull();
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

  it('times go as 1970 dates and come back unchanged', () => {
    expect(toApiTime('09:00')).toBe('1970-01-01T09:00:00.000Z');
    expect(fromApiTime('1970-01-01T18:45:00.000Z')).toBe('18:45');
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

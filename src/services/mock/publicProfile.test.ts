// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicProfileApi } from '../publicProfileTypes';
import type { PublicBookingApi } from '../publicBookingTypes';

const SLUG = 'ngozi-s-hair-studio';
let profiles: PublicProfileApi;
let booking: PublicBookingApi;
let setRole: (role: 'owner' | 'staff') => void;

beforeEach(async () => {
  window.localStorage.clear();
  // a Wednesday morning, before anyone starts
  vi.useFakeTimers({ now: new Date(2026, 11, 16, 8, 0), shouldAdvanceTime: true, advanceTimeDelta: 400 });
  vi.resetModules();
  ({ mockPublicProfileApi: profiles } = await import('./publicProfileMock'));
  ({ mockPublicBookingApi: booking } = await import('./publicBookingMock'));
  setRole = (await import('./businessMock')).mockBusinessControls.setRole;
  return () => vi.useRealTimers();
});

describe('public profile', () => {
  it('opens without signing in and says not found for another link', async () => {
    const profile = await profiles.getProfile(SLUG);
    expect(profile.services.length).toBeGreaterThan(0);
    await expect(profiles.getProfile('someone-else')).rejects.toMatchObject({ code: 'not-found' });
  });

  it('never carries what the owner keeps private', async () => {
    const text = JSON.stringify(await profiles.getProfile(SLUG));
    for (const key of ['materials', 'commission', 'customer', 'staff']) expect(text).not.toContain(key);
  });

  it('keeps the owner’s copy from staff', async () => {
    setRole('staff');
    await expect(profiles.getMine()).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('sends each service to someone who can be booked for it, at the next free time or later', async () => {
    const { services, nextFree } = await profiles.getProfile(SLUG);
    // the longest and the shortest
    for (const service of [services[0]!, services[services.length - 1]!]) {
      const staffId = await profiles.findStaff(SLUG, service.id);
      expect(staffId).not.toBeNull();
      const days = await booking.getOpenDays(SLUG, service.id, staffId!, '2026-12-16', '2026-12-22');
      const [first] = await booking.getTimes(SLUG, service.id, staffId!, days[0]!);
      expect(first! >= nextFree!).toBe(true);
    }
  });

  it('offers only people who do the service, the owner last', async () => {
    const names = async (serviceId: string) => (await profiles.listStaff(SLUG, serviceId)).map((person) => person.name);
    expect(await names('s1')).toEqual(['Chioma', 'Blessing', 'Ngozi']);
    expect(await names('s2')).toEqual(['Blessing', 'Ngozi']);
    await expect(profiles.listStaff(SLUG, 'nothing')).rejects.toMatchObject({ code: 'not-found' });
  });
});

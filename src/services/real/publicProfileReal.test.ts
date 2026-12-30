// the public profile as staging sent it on 2026-12-30 (GET /business/public/acetekh)

import { describe, expect, it } from 'vitest';
import { toPublicProfile } from './publicProfileReal';

const acetekh = {
  businessName: 'Acetekh',
  slug: 'acetekh',
  logo: 'https://res.cloudinary.com/x/logo.png',
  trade: { name: 'Pest Control' },
  alternateTrade: null,
  location: { state: 'Lagos', country: 'Nigeria' },
  jobsDone: 0,
  nextFreeAt: '2026-12-30T09:30:00.000Z',
  openingHours: { wednesday: { enabled: true, openingTime: '1970-01-01T08:00:00.000Z', closingTime: '1970-01-01T17:00:00.000Z' } },
  takingBookings: true,
  bookingsPauseUntilDate: null,
  bookingsPauseMessage: null,
};

describe('public profile', () => {
  it('reads the business, its hours today in Lagos time and its services', () => {
    const service = { id: 's1', name: 'uiux', minutes: 60, price: 7500, depositMode: 'required' as const, deposit: 2250, backOn: null };
    const profile = toPublicProfile(acetekh, [service], new Date('2026-12-30T10:00:00Z'));
    expect(profile).toMatchObject({ slug: 'acetekh', name: 'Acetekh', trade: 'Pest Control', area: 'Lagos', jobsDone: 0, today: { opens: '09:00', closes: '18:00' }, nextFree: '2026-12-30T09:30:00.000Z', services: [service], paused: null });
  });

  it('shows a pause with its date and message', () => {
    const profile = toPublicProfile({ ...acetekh, takingBookings: false, bookingsPauseUntilDate: '2027-01-04', bookingsPauseMessage: 'On holiday' }, []);
    expect(profile.paused).toEqual({ until: '2027-01-04', message: 'On holiday' });
  });
});

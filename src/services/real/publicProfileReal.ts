// M-17's profile card and the owner's view of it, on the public endpoints the booking steps use:
// GET /business/public/{slug} for the business, /customer-booking/{slug}/services and /members.
// TODO(backend): no "about" line, verified flag or WhatsApp number on the public profile yet

import { apiRequest } from '../http';
import type { PublicProfile, PublicProfileApi, PublicService } from '../publicProfileTypes';
import { call } from './authReal';
import { realCustomerBookingApi, toBusiness, type ApiPublicBusiness } from './customerBookingReal';

interface ApiPublicProfile extends ApiPublicBusiness {
  jobsDone?: number | null;
  nextFreeAt?: string | null;
  takingBookings?: boolean;
  bookingsPauseUntilDate?: string | null;
  bookingsPauseMessage?: string | null;
}

export function toPublicProfile(api: ApiPublicProfile, services: PublicService[], now = new Date()): PublicProfile {
  const business = toBusiness(api, now);
  return {
    slug: business.slug,
    name: business.name,
    trade: business.trade,
    area: business.area,
    logoUrl: business.logoUrl,
    verified: business.verified,
    jobsDone: api.jobsDone ?? 0,
    about: null,
    today: business.today,
    nextFree: api.nextFreeAt ?? null,
    services,
    paused: api.takingBookings === false ? { until: api.bookingsPauseUntilDate ?? null, message: api.bookingsPauseMessage ?? '' } : null,
    whatsApp: null,
  };
}

async function profileOf(slug: string): Promise<PublicProfile> {
  const api = await apiRequest<ApiPublicProfile>(`/business/public/${encodeURIComponent(slug)}`, { anonymous: true });
  // an old name answers with the current one; the services follow that
  const services = await realCustomerBookingApi.listServices(api.slug);
  return toPublicProfile(
    api,
    services.map((service) => ({ id: service.id, name: service.name, minutes: service.minutes, price: service.price, depositMode: service.deposit.need, deposit: service.deposit.amount, backOn: null })),
  );
}

export const realPublicProfileApi: PublicProfileApi = {
  getMine: () =>
    call(async () => {
      const { business } = await apiRequest<{ business: { slug: string } }>('/business/profile');
      return profileOf(business.slug);
    }),

  getProfile: (slug) => call(() => profileOf(slug), { 404: 'not-found' }),

  listStaff: async (slug, serviceId) => (await realCustomerBookingApi.listProviders(slug, serviceId)).map(({ id, name, role }) => ({ id, name, role })),

  // whoever is free soonest, within the next 7 days
  findStaff: async (slug, serviceId) => {
    const week = Date.now() + 7 * 24 * 3_600_000;
    const free = (await realCustomerBookingApi.listProviders(slug, serviceId)).filter((person) => person.nextFreeAt && Date.parse(person.nextFreeAt) <= week);
    free.sort((a, b) => Date.parse(a.nextFreeAt!) - Date.parse(b.nextFreeAt!));
    return free[0]?.id ?? null;
  },
};

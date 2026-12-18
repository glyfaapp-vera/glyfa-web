// the business's own details, services and calendar, with samples for what isn't filled in yet.
// verified, jobs done and the sentence about the business are made up: the profile has no fields for them

import { DEFAULT_HOURS, weekdayOf } from '@/flows/profile/profileRules';
import { depositAmount } from '@/flows/services/serviceRules';
import { addDays, dateKey } from '@/lib/availability';
import { AuthApiError } from '../authTypes';
import type { PublicProfile, PublicProfileApi } from '../publicProfileTypes';
import { MOCK_PEOPLE } from './availabilityMock';
import { mockBookingPause, mockKnownSlug, mockSlug } from './bookingLinkMock';
import { mockBusinessControls, mockPublishedProfile } from './businessMock';
import { mockFreeStarts } from './publicBookingMock';
import { mockBookableService, mockOfferedServices, mockStaffDoes } from './serviceMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const DAYS_AHEAD = 7;

interface Opening {
  staffId: string;
  startsAt: string;
}

/** the first start in the next 7 days, whoever it's with */
function firstFree(serviceId: string, minutes: number): Opening | null {
  const people = MOCK_PEOPLE.filter((person) => mockStaffDoes(person.id, serviceId));
  const today = dateKey(new Date());
  for (let day = 0; day < DAYS_AHEAD; day++) {
    const key = addDays(today, day);
    const starts = people.flatMap((person) => mockFreeStarts(person.id, minutes, key).slice(0, 1).map((startsAt) => ({ staffId: person.id, startsAt })));
    if (starts.length) return starts.reduce((best, item) => (item.startsAt < best.startsAt ? item : best));
  }
  return null;
}

function build(): PublicProfile {
  const { name, trade, location, hours, logo } = mockPublishedProfile();
  const catalog = mockOfferedServices();
  const day = (hours ?? DEFAULT_HOURS)[weekdayOf(new Date())];
  const starts = catalog.filter((service) => !service.backOn).flatMap((service) => firstFree(service.id, service.minutes)?.startsAt ?? []).sort();
  return {
    slug: mockSlug(),
    paused: mockBookingPause(),
    whatsApp: '+2348031112233',
    name: name ?? 'My business',
    trade,
    area: location?.area ?? 'Lekki, Lagos',
    logoUrl: logo?.kind === 'photo' ? logo.url : null,
    verified: true,
    jobsDone: 124,
    about: 'Braids, wig installs and natural hair care in Lekki.',
    today: day.open ? { opens: day.opens, closes: day.closes } : null,
    nextFree: starts[0] ?? null,
    services: catalog.map((service) => ({ id: service.id, name: service.name, minutes: service.minutes, price: service.price, depositMode: service.depositMode, deposit: depositAmount(service), backOn: service.backOn })),
  };
}

function known(slug: string) {
  if (!mockKnownSlug(slug)) throw new AuthApiError('not-found', 'No booking page at this link');
}

export const mockPublicProfileApi: PublicProfileApi = {
  async getMine() {
    await wait(350);
    if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
    return build();
  },

  async getProfile(slug) {
    await wait(400);
    known(slug);
    return build();
  },

  async listStaff(slug, serviceId) {
    await wait(300);
    known(slug);
    if (!mockBookableService(serviceId)) throw new AuthApiError('not-found', 'This service is not offered');
    const people = MOCK_PEOPLE.filter((person) => mockStaffDoes(person.id, serviceId));
    return people.map(({ id, name, role, title }) => ({ id, name, role, title })).sort((a, b) => Number(a.role === 'owner') - Number(b.role === 'owner'));
  },

  async findStaff(slug, serviceId) {
    await wait(300);
    known(slug);
    const service = mockBookableService(serviceId);
    if (!service) throw new AuthApiError('not-found', 'This service is not offered');
    return firstFree(service.id, service.minutes)?.staffId ?? null;
  },
};

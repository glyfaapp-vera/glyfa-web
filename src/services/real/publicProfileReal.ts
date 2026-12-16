// TODO(backend): proposed paths, see README

import { apiRequest } from '../http';
import type { PublicProfile, PublicProfileApi, PublicStaff } from '../publicProfileTypes';
import { call } from './authReal';

const base = (slug: string) => `/public/booking/${encodeURIComponent(slug)}`;

export const realPublicProfileApi: PublicProfileApi = {
  getMine: () => call(() => apiRequest<PublicProfile>('/business/public-profile')),
  getProfile: (slug) => call(() => apiRequest<PublicProfile>(base(slug), { anonymous: true })),
  listStaff: (slug, serviceId) => call(() => apiRequest<PublicStaff[]>(`${base(slug)}/services/${encodeURIComponent(serviceId)}/staff`, { anonymous: true })),
  findStaff: (slug, serviceId) =>
    call(async () => (await apiRequest<{ staffId: string | null }>(`${base(slug)}/services/${encodeURIComponent(serviceId)}/first-free`, { anonymous: true })).staffId),
};

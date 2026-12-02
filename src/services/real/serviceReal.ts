// TODO(backend): proposal (see README, "Services"). only this file needs updating

import { apiRequest } from '../http';
import type { Service, ServiceApi, ServiceChangeCheck, ServiceSaved } from '../serviceTypes';
import { call } from './authReal';

export const realServiceApi: ServiceApi = {
  listServices: () => call(() => apiRequest<Service[]>('/services')),
  createService: (draft) => call(() => apiRequest<ServiceSaved>('/services', { method: 'POST', body: draft })),
  checkChange: (id, change) =>
    call(() =>
      apiRequest<ServiceChangeCheck>(`/services/${encodeURIComponent(id)}/check-change`, { method: 'POST', body: change }),
    ),
  updateService: (id, change) =>
    call(() =>
      apiRequest<ServiceSaved & { upcomingKept: number }>(`/services/${encodeURIComponent(id)}`, { method: 'PATCH', body: change }),
    ),
};

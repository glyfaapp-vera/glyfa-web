// mock until 'services' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockServiceApi, mockServiceControls as mockControlsImpl } from './mock/serviceMock';
import { realServiceApi } from './real/serviceReal';
import type { ServiceApi } from './serviceTypes';

export * from './serviceTypes';

// which services each staff member does is asked by member id, and those ids come from the team
// API. while the team is still mock its ids mean nothing to the backend, so these two calls
// follow the team, not the services
const staffServicesApi: Pick<ServiceApi, 'getStaffServices' | 'setStaffServices'> = isLive('team') ? realServiceApi : mockServiceApi;

export const serviceApi: ServiceApi = isLive('services')
  ? { ...realServiceApi, getStaffServices: staffServicesApi.getStaffServices, setStaffServices: staffServicesApi.setStaffServices }
  : mockServiceApi;

/** null with the real API */
export const mockServiceControls = isLive('services') ? null : mockControlsImpl;

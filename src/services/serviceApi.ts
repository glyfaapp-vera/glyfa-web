// screens import from here. real backend once 'services' is live in backendLive.ts and VITE_USE_MOCK_API=false

import { isLive } from './backendLive';
import { mockServiceApi, mockServiceControls as mockControlsImpl } from './mock/serviceMock';
import { realServiceApi } from './real/serviceReal';
import type { ServiceApi } from './serviceTypes';

export * from './serviceTypes';

export const serviceApi: ServiceApi = isLive('services') ? realServiceApi : mockServiceApi;

/** null with the real API */
export const mockServiceControls = isLive('services') ? null : mockControlsImpl;

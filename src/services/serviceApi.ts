// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import { mockServiceApi, mockServiceControls as mockControlsImpl } from './mock/serviceMock';
import { realServiceApi } from './real/serviceReal';
import type { ServiceApi } from './serviceTypes';

export * from './serviceTypes';

export const serviceApi: ServiceApi = USE_MOCK_API ? mockServiceApi : realServiceApi;

/** null with the real API */
export const mockServiceControls = USE_MOCK_API ? mockControlsImpl : null;

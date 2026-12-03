// screens import from here. real backend once 'business' is live in backendLive.ts and VITE_USE_MOCK_API=false

import { isLive } from './backendLive';
import type { BusinessApi } from './businessTypes';
import { mockBusinessApi, mockBusinessControls as mockControlsImpl } from './mock/businessMock';
import { realBusinessApi } from './real/businessReal';

export * from './businessTypes';

export const businessApi: BusinessApi = isLive('business') ? realBusinessApi : mockBusinessApi;

/** null with the real API */
export const mockBusinessControls = isLive('business') ? null : mockControlsImpl;

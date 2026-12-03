// mock until 'business' is live in backendLive.ts

import { isLive } from './backendLive';
import type { BusinessApi } from './businessTypes';
import { mockBusinessApi, mockBusinessControls as mockControlsImpl } from './mock/businessMock';
import { realBusinessApi } from './real/businessReal';

export * from './businessTypes';

export const businessApi: BusinessApi = isLive('business') ? realBusinessApi : mockBusinessApi;

/** null with the real API */
export const mockBusinessControls = isLive('business') ? null : mockControlsImpl;

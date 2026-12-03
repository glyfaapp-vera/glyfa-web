// mock until 'home' is live in backendLive.ts

import { isLive } from './backendLive';
import type { HomeApi } from './homeTypes';
import { mockHomeApi, mockHomeControls as mockControlsImpl } from './mock/homeMock';
import { realHomeApi } from './real/homeReal';

export * from './homeTypes';

export const homeApi: HomeApi = isLive('home') ? realHomeApi : mockHomeApi;

/** null with the real API */
export const mockHomeControls = isLive('home') ? null : mockControlsImpl;

// screens import from here. real backend once 'security' is live in backendLive.ts and VITE_USE_MOCK_API=false

import { isLive } from './backendLive';
import { mockSecurityApi, mockSecurityControls as mockControlsImpl } from './mock/securityMock';
import { realSecurityApi } from './real/securityReal';
import type { SecurityApi } from './securityTypes';

export * from './securityTypes';

export const securityApi: SecurityApi = isLive('security') ? realSecurityApi : mockSecurityApi;

/** null with the real API */
export const mockSecurityControls = isLive('security') ? null : mockControlsImpl;

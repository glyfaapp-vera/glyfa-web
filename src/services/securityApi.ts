// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import { mockSecurityApi, mockSecurityControls as mockControlsImpl } from './mock/securityMock';
import { realSecurityApi } from './real/securityReal';
import type { SecurityApi } from './securityTypes';

export * from './securityTypes';

export const securityApi: SecurityApi = USE_MOCK_API ? mockSecurityApi : realSecurityApi;

/** null with the real API */
export const mockSecurityControls = USE_MOCK_API ? mockControlsImpl : null;

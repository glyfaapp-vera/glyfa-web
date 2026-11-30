// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import type { AuthApi } from './authTypes';
import { mockAuthApi, mockControls as mockControlsImpl } from './mock/authMock';
import { realAuthApi } from './real/authReal';

export * from './authTypes';

export const authApi: AuthApi = USE_MOCK_API ? mockAuthApi : realAuthApi;

/** null with the real API */
export const mockControls = USE_MOCK_API ? mockControlsImpl : null;

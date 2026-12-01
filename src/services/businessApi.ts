// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import type { BusinessApi } from './businessTypes';
import { mockBusinessApi, mockBusinessControls as mockControlsImpl } from './mock/businessMock';
import { realBusinessApi } from './real/businessReal';

export * from './businessTypes';

export const businessApi: BusinessApi = USE_MOCK_API ? mockBusinessApi : realBusinessApi;

/** null with the real API */
export const mockBusinessControls = USE_MOCK_API ? mockControlsImpl : null;

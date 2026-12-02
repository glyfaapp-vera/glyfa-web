// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import type { HomeApi } from './homeTypes';
import { mockHomeApi, mockHomeControls as mockControlsImpl } from './mock/homeMock';
import { realHomeApi } from './real/homeReal';

export * from './homeTypes';

export const homeApi: HomeApi = USE_MOCK_API ? mockHomeApi : realHomeApi;

/** null with the real API */
export const mockHomeControls = USE_MOCK_API ? mockControlsImpl : null;

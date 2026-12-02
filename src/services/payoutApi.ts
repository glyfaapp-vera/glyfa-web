// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import { mockPayoutApi } from './mock/payoutMock';
import type { PayoutApi } from './payoutTypes';
import { realPayoutApi } from './real/payoutReal';

export * from './payoutTypes';

export const payoutApi: PayoutApi = USE_MOCK_API ? mockPayoutApi : realPayoutApi;

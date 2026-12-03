// screens import from here. real backend once 'payout' is live in backendLive.ts and VITE_USE_MOCK_API=false

import { isLive } from './backendLive';
import { mockPayoutApi } from './mock/payoutMock';
import type { PayoutApi } from './payoutTypes';
import { realPayoutApi } from './real/payoutReal';

export * from './payoutTypes';

export const payoutApi: PayoutApi = isLive('payout') ? realPayoutApi : mockPayoutApi;

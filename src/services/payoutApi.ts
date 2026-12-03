// mock until 'payout' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockPayoutApi } from './mock/payoutMock';
import type { PayoutApi } from './payoutTypes';
import { realPayoutApi } from './real/payoutReal';

export * from './payoutTypes';

export const payoutApi: PayoutApi = isLive('payout') ? realPayoutApi : mockPayoutApi;

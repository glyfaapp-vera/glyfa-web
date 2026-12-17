// mock until 'team' is live in backendLive.ts

import { isLive } from './backendLive';
import type { CommissionApi } from './commissionTypes';
import { mockCommissionApi } from './mock/commissionMock';
import { realCommissionApi } from './real/commissionReal';

export * from './commissionTypes';

export const commissionApi: CommissionApi = isLive('team') ? realCommissionApi : mockCommissionApi;

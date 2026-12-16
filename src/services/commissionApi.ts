// mock only until the backend has commission per person

import type { CommissionApi } from './commissionTypes';
import { mockCommissionApi } from './mock/commissionMock';

export * from './commissionTypes';

export const commissionApi: CommissionApi = mockCommissionApi;

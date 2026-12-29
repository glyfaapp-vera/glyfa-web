// mock until 'customerVisits' is live in backendLive.ts

import { isLive } from './backendLive';
import type { CustomerVisitApi } from './customerVisitTypes';
import { mockCustomerVisitApi } from './mock/customerVisitMock';
import { realCustomerVisitApi } from './real/customerVisitReal';

export * from './customerVisitTypes';

export const customerVisitApi: CustomerVisitApi = isLive('customerVisits') ? realCustomerVisitApi : mockCustomerVisitApi;

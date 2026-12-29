// mock until 'customerBooking' is live in backendLive.ts and the API has the customer's own booking

import { isLive } from './backendLive';
import type { CustomerVisitApi } from './customerVisitTypes';
import { mockCustomerVisitApi } from './mock/customerVisitMock';
import { realCustomerVisitApi } from './real/customerVisitReal';

export * from './customerVisitTypes';

export const customerVisitApi: CustomerVisitApi = isLive('customerBooking') ? realCustomerVisitApi : mockCustomerVisitApi;

// mock until 'customerVisits' is live in backendLive.ts

import { isLive } from './backendLive';
import type { CustomerVisitApi } from './customerVisitTypes';
import { mockCustomerVisitApi } from './mock/customerVisitMock';
import { realCustomerVisitApi } from './real/customerVisitReal';

export * from './customerVisitTypes';

/** the booking steps link to the customer's own pages only when both run on the same data */
export const canOpenVisits = isLive('customerVisits') === isLive('customerBooking');

export const customerVisitApi: CustomerVisitApi = isLive('customerVisits') ? realCustomerVisitApi : mockCustomerVisitApi;

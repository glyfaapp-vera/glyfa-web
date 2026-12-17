// mock until 'customers' is live in backendLive.ts

import { isLive } from './backendLive';
import type { CustomerApi } from './customerTypes';
import { mockCustomerApi } from './mock/customerMock';
import { realCustomerApi } from './real/customerReal';

export * from './customerTypes';

// a yes recorded during a visit goes by booking id, and bookings aren't in the API yet, so
// those calls stay on the mock
export const customerApi: CustomerApi = isLive('customers') ? { ...mockCustomerApi, ...realCustomerApi } : mockCustomerApi;

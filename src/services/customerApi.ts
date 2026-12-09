// mock only until the backend has a customers endpoint

import type { CustomerApi } from './customerTypes';
import { mockCustomerApi } from './mock/customerMock';

export * from './customerTypes';

export const customerApi: CustomerApi = mockCustomerApi;

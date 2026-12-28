// mock until 'customerBooking' is live in backendLive.ts

import { isLive } from './backendLive';
import type { CustomerBookingApi } from './customerBookingTypes';
import { mockCustomerBookingApi } from './mock/customerBookingMock';
import { realCustomerBookingApi } from './real/customerBookingReal';

export * from './customerBookingTypes';

export const customerBookingApi: CustomerBookingApi = isLive('customerBooking') ? realCustomerBookingApi : mockCustomerBookingApi;

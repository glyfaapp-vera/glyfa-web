// mock until 'bookings' is live in backendLive.ts

import { isLive } from './backendLive';
import type { BookingApi } from './bookingTypes';
import { mockBookingApi } from './mock/bookingMock';
import { realBookingApi } from './real/bookingReal';

export * from './bookingTypes';

export const bookingApi: BookingApi = isLive('bookings') ? realBookingApi : mockBookingApi;

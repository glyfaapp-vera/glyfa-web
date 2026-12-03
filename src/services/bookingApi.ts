// screens import from here. real backend once 'bookings' is live in backendLive.ts and VITE_USE_MOCK_API=false

import { isLive } from './backendLive';
import type { BookingApi } from './bookingTypes';
import { mockBookingApi } from './mock/bookingMock';
import { realBookingApi } from './real/bookingReal';

export * from './bookingTypes';

export const bookingApi: BookingApi = isLive('bookings') ? realBookingApi : mockBookingApi;

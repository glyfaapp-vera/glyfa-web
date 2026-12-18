// mock until 'bookings' is live in backendLive.ts, like the customer's page it changes

import type { BookingLinkApi } from './bookingLinkTypes';
import { mockBookingLinkApi } from './mock/bookingLinkMock';

export * from './bookingLinkTypes';

// TODO(backend): no endpoints yet, see bookingLinkTypes
export const bookingLinkApi: BookingLinkApi = mockBookingLinkApi;

// M-17b. the link name and pausing follow the business profile, which is live

import { isLive } from './backendLive';
import type { BookingLinkApi } from './bookingLinkTypes';
import { mockBookingLinkApi } from './mock/bookingLinkMock';
import { realBookingLinkApi } from './real/bookingLinkReal';

export * from './bookingLinkTypes';

export const bookingLinkApi: BookingLinkApi = isLive('business') ? realBookingLinkApi : mockBookingLinkApi;

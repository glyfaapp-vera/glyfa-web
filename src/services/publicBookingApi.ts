// mock until 'bookings' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockPublicBookingApi } from './mock/publicBookingMock';
import type { PublicBookingApi } from './publicBookingTypes';
import { realPublicBookingApi } from './real/publicBookingReal';

export * from './publicBookingTypes';

export const publicBookingApi: PublicBookingApi = isLive('bookings') ? realPublicBookingApi : mockPublicBookingApi;

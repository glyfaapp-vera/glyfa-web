// mock until 'bookings' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockPublicProfileApi } from './mock/publicProfileMock';
import type { PublicProfileApi } from './publicProfileTypes';
import { realPublicProfileApi } from './real/publicProfileReal';

export * from './publicProfileTypes';

export const publicProfileApi: PublicProfileApi = isLive('bookings') ? realPublicProfileApi : mockPublicProfileApi;

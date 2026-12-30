// the profile card (M-17) reads the same public endpoints as the booking steps

import { isLive } from './backendLive';
import { mockPublicProfileApi } from './mock/publicProfileMock';
import type { PublicProfileApi } from './publicProfileTypes';
import { realPublicProfileApi } from './real/publicProfileReal';

export * from './publicProfileTypes';

export const publicProfileApi: PublicProfileApi = isLive('customerBooking') ? realPublicProfileApi : mockPublicProfileApi;

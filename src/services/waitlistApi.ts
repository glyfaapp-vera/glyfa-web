// mock until 'customerBooking' is live in backendLive.ts and the API has a waitlist

import { isLive } from './backendLive';
import { mockWaitlistApi } from './mock/waitlistMock';
import { realWaitlistApi } from './real/waitlistReal';
import type { WaitlistApi } from './waitlistTypes';

export * from './waitlistTypes';

export const waitlistApi: WaitlistApi = isLive('customerBooking') ? realWaitlistApi : mockWaitlistApi;

// joining (with a code) and the owner's list are live with 'waitlist'; taking an offered time isn't yet

import { isLive } from './backendLive';
import { mockWaitlistApi } from './mock/waitlistMock';
import { realWaitlistApi } from './real/waitlistReal';
import type { WaitlistApi } from './waitlistTypes';

export * from './waitlistTypes';

/** joining needs the waitlist and the booking page on the same backend, or it would save a real service into the mock */
export const canJoinWaitlist = isLive('waitlist') === isLive('customerBooking');

export const waitlistApi: WaitlistApi = isLive('waitlist') ? realWaitlistApi : mockWaitlistApi;

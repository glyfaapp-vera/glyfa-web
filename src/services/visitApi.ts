// real once the calendar or bookings are live: a visit opens from the calendar's real bookings.
// the API has no way to change a booking yet, so the real one leaves those buttons out

import { isLive } from './backendLive';
import { mockVisitApi } from './mock/visitMock';
import { realVisitApi } from './real/visitReal';
import type { VisitApi } from './visitTypes';

export * from './visitTypes';

export const visitApi: VisitApi = isLive('bookings') || isLive('availability') ? realVisitApi : mockVisitApi;

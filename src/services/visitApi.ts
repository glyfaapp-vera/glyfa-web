// mock until 'bookings' is live in backendLive.ts. the API has no way to change a booking yet

import { isLive } from './backendLive';
import { mockVisitApi } from './mock/visitMock';
import { realVisitApi } from './real/visitReal';
import type { VisitApi } from './visitTypes';

export * from './visitTypes';

export const visitApi: VisitApi = isLive('bookings') ? realVisitApi : mockVisitApi;

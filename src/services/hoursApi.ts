// hours, breaks and days off, for the screens that only need those. live with 'team': they go by
// member id, so they have to come from the same place the team does. the calendar itself stays on
// availabilityApi until the backend has bookings

import type { AvailabilityApi } from './availabilityTypes';
import { isLive } from './backendLive';
import { mockAvailabilityApi } from './mock/availabilityMock';
import { realAvailabilityApi } from './real/availabilityReal';

export const hoursApi: Pick<AvailabilityApi, 'listPeople' | 'getAvailability' | 'checkChange' | 'applyChange' | 'getOpenTimes'> = isLive('team') ? realAvailabilityApi : mockAvailabilityApi;

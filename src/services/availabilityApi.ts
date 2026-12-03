// mock until 'availability' is live in backendLive.ts

import type { AvailabilityApi } from './availabilityTypes';
import { isLive } from './backendLive';
import { mockAvailabilityApi } from './mock/availabilityMock';
import { realAvailabilityApi } from './real/availabilityReal';

export * from './availabilityTypes';

export const availabilityApi: AvailabilityApi = isLive('availability') ? realAvailabilityApi : mockAvailabilityApi;

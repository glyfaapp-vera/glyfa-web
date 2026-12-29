// mock until 'bookings' is live in backendLive.ts. the API has no jobs yet

import { isLive } from './backendLive';
import type { JobApi } from './jobTypes';
import { mockJobApi } from './mock/jobMock';
import { realJobApi } from './real/jobReal';

export * from './jobTypes';

export const jobApi: JobApi = isLive('bookings') ? realJobApi : mockJobApi;

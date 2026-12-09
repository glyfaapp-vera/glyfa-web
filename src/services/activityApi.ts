// mock only until the backend has an activity log endpoint

import type { ActivityApi } from './activityTypes';
import { mockActivityApi } from './mock/activityMock';

export * from './activityTypes';

export const activityApi: ActivityApi = mockActivityApi;

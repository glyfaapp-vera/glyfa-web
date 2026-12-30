// the activity log (M-46) is live with 'activity'

import type { ActivityApi } from './activityTypes';
import { isLive } from './backendLive';
import { mockActivityApi } from './mock/activityMock';
import { realActivityApi } from './real/activityReal';

export * from './activityTypes';

export const activityApi: ActivityApi = isLive('activity') ? realActivityApi : mockActivityApi;

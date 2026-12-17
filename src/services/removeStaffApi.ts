// mock until 'team' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockRemoveStaffApi } from './mock/removeStaffMock';
import { realRemoveStaffApi } from './real/removeStaffReal';
import type { RemoveStaffApi } from './removeStaffTypes';

export * from './removeStaffTypes';

export const removeStaffApi: RemoveStaffApi = isLive('team') ? realRemoveStaffApi : mockRemoveStaffApi;

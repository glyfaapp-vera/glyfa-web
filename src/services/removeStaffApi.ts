// mock only until the backend can remove staff (GB0-169)

import { mockRemoveStaffApi } from './mock/removeStaffMock';
import type { RemoveStaffApi } from './removeStaffTypes';

export * from './removeStaffTypes';

export const removeStaffApi: RemoveStaffApi = mockRemoveStaffApi;

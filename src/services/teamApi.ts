// screens import from here. real backend once 'team' is live in backendLive.ts and VITE_USE_MOCK_API=false

import { isLive } from './backendLive';
import { mockTeamApi } from './mock/teamMock';
import { realTeamApi } from './real/teamReal';
import type { TeamApi } from './teamTypes';

export * from './teamTypes';

export const teamApi: TeamApi = isLive('team') ? realTeamApi : mockTeamApi;

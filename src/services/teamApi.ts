// mock until 'team' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockTeamApi } from './mock/teamMock';
import { realTeamApi } from './real/teamReal';
import type { TeamApi } from './teamTypes';

export * from './teamTypes';

export const teamApi: TeamApi = isLive('team') ? realTeamApi : mockTeamApi;

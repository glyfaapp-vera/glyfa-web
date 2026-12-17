// mock until 'team' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockTeamHoursApi } from './mock/teamHoursMock';
import { realTeamHoursApi } from './real/teamHoursReal';
import type { TeamHoursApi } from './teamHoursTypes';

export * from './teamHoursTypes';

export const teamHoursApi: TeamHoursApi = isLive('team') ? realTeamHoursApi : mockTeamHoursApi;

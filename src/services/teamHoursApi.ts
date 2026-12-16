// mock only until the backend has what M-34 needs

import { mockTeamHoursApi } from './mock/teamHoursMock';
import type { TeamHoursApi } from './teamHoursTypes';

export * from './teamHoursTypes';

export const teamHoursApi: TeamHoursApi = mockTeamHoursApi;

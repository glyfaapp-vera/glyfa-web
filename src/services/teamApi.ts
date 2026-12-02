// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import { mockTeamApi } from './mock/teamMock';
import { realTeamApi } from './real/teamReal';
import type { TeamApi } from './teamTypes';

export * from './teamTypes';

export const teamApi: TeamApi = USE_MOCK_API ? mockTeamApi : realTeamApi;

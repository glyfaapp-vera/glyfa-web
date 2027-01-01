// mock until 'launchWaitlist' is live in backendLive.ts. TODO(release): the mock keeps no numbers
// and sends no texts, so this page can't go on glyfaapp.com until it's live

import { isLive } from './backendLive';
import type { LaunchWaitlistApi } from './launchWaitlistTypes';
import { mockLaunchWaitlistApi } from './mock/launchWaitlistMock';
import { realLaunchWaitlistApi } from './real/launchWaitlistReal';

export * from './launchWaitlistTypes';

export const launchWaitlistApi: LaunchWaitlistApi = isLive('launchWaitlist') ? realLaunchWaitlistApi : mockLaunchWaitlistApi;

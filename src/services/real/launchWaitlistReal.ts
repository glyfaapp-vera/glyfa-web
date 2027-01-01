// TODO(backend): proposed paths, see README. public, no sign-in

import { apiRequest } from '../http';
import type { LaunchEntry, LaunchWaitlistApi } from '../launchWaitlistTypes';
import { call } from './authReal';

export const realLaunchWaitlistApi: LaunchWaitlistApi = {
  join: (phone) => call(() => apiRequest<LaunchEntry>('/launch-waitlist', { method: 'POST', body: { phone }, anonymous: true })),
  saveDetails: (id, details) =>
    call(async () => {
      await apiRequest<unknown>(`/launch-waitlist/${encodeURIComponent(id)}`, { method: 'PATCH', body: details, anonymous: true });
    }),
};

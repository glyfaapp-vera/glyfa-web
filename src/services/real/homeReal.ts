// TODO(backend): proposal. bookings and monthly counts depend on features that aren't built yet.
// only this file needs updating, screens only see HomeApi

import { apiRequest } from '../http';
import type { HomeApi, HomeSummary } from '../homeTypes';
import { call } from './authReal';

export const realHomeApi: HomeApi = {
  getHome: () => call(() => apiRequest<HomeSummary>('/home')),
};

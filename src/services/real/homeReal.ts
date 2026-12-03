// TODO(backend): proposed, needs bookings to exist first

import { apiRequest } from '../http';
import type { HomeApi, HomeSummary } from '../homeTypes';
import { call } from './authReal';

export const realHomeApi: HomeApi = {
  getHome: () => call(() => apiRequest<HomeSummary>('/home')),
};

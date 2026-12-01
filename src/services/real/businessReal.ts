// TODO(backend): paths and shapes are a proposal (see README, "Business profile").
// only this file needs updating, screens only see BusinessApi

import type { BusinessApi, BusinessProfileState, ProfileChange, SavedProfile } from '../businessTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

export const realBusinessApi: BusinessApi = {
  getProfile: () => call(() => apiRequest<BusinessProfileState>('/business/profile')),

  saveProfile: (profile) =>
    call(() => apiRequest<SavedProfile>('/business/profile', { method: 'PUT', body: profile })),

  uploadLogo: (file) =>
    call(() => {
      const form = new FormData();
      form.append('file', file);
      // slow on mobile data
      return apiRequest<{ fileId: string; url: string }>('/business/logo', {
        method: 'POST',
        body: form,
        timeoutMs: 60_000,
      });
    }),

  getProfileHistory: () => call(() => apiRequest<ProfileChange[]>('/business/profile/history')),
};

// TODO(backend): paths and shapes are a proposal (see README, "Business profile").
// only this file needs updating, screens only see BusinessApi

import type { BusinessApi, BusinessProfileState, ProfileChange, SavedProfile } from '../businessTypes';
import { apiRequest, uploadWithProgress } from '../http';
import { call } from './authReal';

export const realBusinessApi: BusinessApi = {
  getProfile: () => call(() => apiRequest<BusinessProfileState>('/business/profile')),

  saveProfile: (profile) =>
    call(() => apiRequest<SavedProfile>('/business/profile', { method: 'PUT', body: profile })),

  uploadLogo: (file, onProgress) =>
    call(() => {
      const form = new FormData();
      form.append('file', file);
      // slow on mobile data, so allow a minute and report progress
      return uploadWithProgress<{ fileId: string; url: string }>('/business/logo', form, { onProgress });
    }),

  getProfileHistory: () => call(() => apiRequest<ProfileChange[]>('/business/profile/history')),
};

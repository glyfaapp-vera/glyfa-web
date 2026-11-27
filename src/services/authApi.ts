// Entry point for auth calls. Screens import from here and never need to know
// whether they're talking to the mock or the real backend.
//
// Switch with VITE_USE_MOCK_API in .env.local:  true (default) = mock, false = real.

import { USE_MOCK_API } from '@/config';
import type { AuthApi } from './authTypes';
import { mockAuthApi, mockControls as mockControlsImpl } from './mock/authMock';
import { realAuthApi } from './real/authReal';

export * from './authTypes';

export const authApi: AuthApi = USE_MOCK_API ? mockAuthApi : realAuthApi;

/** Mock-only test controls (e.g. pick a recovery outcome). `null` when using the real API. */
export const mockControls = USE_MOCK_API ? mockControlsImpl : null;

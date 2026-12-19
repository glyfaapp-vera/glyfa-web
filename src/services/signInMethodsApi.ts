// live with 'auth'; Apple stays mock only (see signInMethodsTypes)

import { isLive } from './backendLive';
import { mockSignInMethodsApi } from './mock/signInMethodsMock';
import { realSignInMethodsApi } from './real/signInMethodsReal';
import type { SignInMethodsApi } from './signInMethodsTypes';

export * from './signInMethodsTypes';

export const signInMethodsApi: SignInMethodsApi = isLive('auth') ? realSignInMethodsApi : mockSignInMethodsApi;

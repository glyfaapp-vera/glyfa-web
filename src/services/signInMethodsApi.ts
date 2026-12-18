// mock only (see signInMethodsTypes)

import type { SignInMethodsApi } from './signInMethodsTypes';
import { mockSignInMethodsApi } from './mock/signInMethodsMock';

export * from './signInMethodsTypes';

export const signInMethodsApi: SignInMethodsApi = mockSignInMethodsApi;

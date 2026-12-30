// the backend has backup owners and takeovers. removing one, allowing a request early and picking
// someone by phone aren't there yet: see support in real/backupOwnerReal

import type { BackupOwnerApi } from './backupOwnerTypes';
import { isLive } from './backendLive';
import { mockBackupOwnerApi } from './mock/backupOwnerMock';
import { realBackupOwnerApi } from './real/backupOwnerReal';

export * from './backupOwnerTypes';

export const backupOwnerApi: BackupOwnerApi = isLive('backupOwner') ? realBackupOwnerApi : mockBackupOwnerApi;

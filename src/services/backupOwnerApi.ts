// mock only until the backend has backup owners (TODO(backend), see backupOwnerTypes)

import type { BackupOwnerApi } from './backupOwnerTypes';
import { mockBackupOwnerApi } from './mock/backupOwnerMock';

export * from './backupOwnerTypes';

export const backupOwnerApi: BackupOwnerApi = mockBackupOwnerApi;

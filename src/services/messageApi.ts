// mock until 'messages' is live in backendLive.ts

import { isLive } from './backendLive';
import type { MessageApi } from './messageTypes';
import { mockMessageApi } from './mock/messageMock';
import { realMessageApi } from './real/messageReal';

export * from './messageTypes';

export const messageApi: MessageApi = isLive('messages') ? realMessageApi : mockMessageApi;

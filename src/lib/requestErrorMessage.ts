// fallback copy for API errors a screen doesn't handle itself

import { commonCopy } from '@/data/authCopy';
import { formatTime } from '@/lib/time';
import { AuthApiError } from '@/services/authTypes';

export function requestErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError) {
    if (error.code === 'network') return commonCopy.network;
    if (error.code === 'timeout') return commonCopy.timeout;
    if (error.code === 'conflict') return commonCopy.conflict;
    if (error.code === 'too-many') return commonCopy.tooMany(error.retryAt ? formatTime(new Date(error.retryAt).toISOString()) : undefined);
  }
  return commonCopy.server;
}

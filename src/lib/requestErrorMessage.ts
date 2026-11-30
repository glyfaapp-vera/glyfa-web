// fallback copy for API errors a screen doesn't handle itself

import { commonCopy } from '@/data/authCopy';
import { AuthApiError } from '@/services/authTypes';

export function requestErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError) {
    if (error.code === 'network') return commonCopy.network;
    if (error.code === 'timeout') return commonCopy.timeout;
  }
  return commonCopy.server;
}

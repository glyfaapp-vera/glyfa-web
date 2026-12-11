import { describe, expect, it } from 'vitest';
import { commonCopy } from '@/data/authCopy';
import { AuthApiError } from '@/services/authTypes';
import { requestErrorMessage } from './requestErrorMessage';

describe('requestErrorMessage', () => {
  it('asks the user to check their connection when the server could not be reached', () => {
    expect(requestErrorMessage(new AuthApiError('network', 'x'))).toBe(commonCopy.network);
  });

  it('says the request took too long on a timeout', () => {
    expect(requestErrorMessage(new AuthApiError('timeout', 'x'))).toBe(commonCopy.timeout);
  });

  it('asks the user to wait, saying until when if the backend said', () => {
    const at = new Date(2026, 11, 11, 16, 6, 7).getTime();
    expect(requestErrorMessage(new AuthApiError('too-many', 'x', at))).toBe('Please wait a moment. You can try again at 4:06 pm.');
    expect(requestErrorMessage(new AuthApiError('too-many', 'x'))).toBe('Please wait a moment, then try again.');
  });

  it('blames the server, not the connection, for server errors and anything unexpected', () => {
    expect(requestErrorMessage(new AuthApiError('server', 'x'))).toBe(commonCopy.server);
    expect(requestErrorMessage(new Error('boom'))).toBe(commonCopy.server);
  });
});

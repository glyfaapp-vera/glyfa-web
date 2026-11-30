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

  it('blames the server, not the connection, for server errors and anything unexpected', () => {
    expect(requestErrorMessage(new AuthApiError('server', 'x'))).toBe(commonCopy.server);
    expect(requestErrorMessage(new Error('boom'))).toBe(commonCopy.server);
  });
});

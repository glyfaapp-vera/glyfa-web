import { beforeEach, describe, expect, it } from 'vitest';
import { PasskeyNoMatchError } from '../securityTypes';
import { mockSecurityApi, mockSecurityControls } from './securityMock';

beforeEach(() => {
  window.localStorage.clear();
});

describe('mock sign-in and security', () => {
  it('every shortcut starts off and setup has not been seen', async () => {
    const state = await mockSecurityApi.getSecurity();
    expect(state.shortcuts).toEqual({ passkey: false, google: false, apple: false });
    expect(state.setupSeen).toBe(false);
  });

  it('remembers shortcuts and that setup was seen', async () => {
    await mockSecurityApi.setShortcut('passkey', true);
    await mockSecurityApi.markSetupSeen();
    const state = await mockSecurityApi.getSecurity();
    expect(state.shortcuts.passkey).toBe(true);
    expect(state.setupSeen).toBe(true);
  });

  it('unlock fails with PasskeyNoMatchError when told to', async () => {
    mockSecurityControls.setNextUnlockFails(true);
    await expect(mockSecurityApi.unlockWithPasskey()).rejects.toBeInstanceOf(PasskeyNoMatchError);
    mockSecurityControls.setNextUnlockFails(false);
    await expect(mockSecurityApi.unlockWithPasskey()).resolves.toBeUndefined();
  });

  it('accepts 1234 as the unlock code', async () => {
    expect(await mockSecurityApi.verifyUnlockCode('1234')).toBe('ok');
    expect(await mockSecurityApi.verifyUnlockCode('1111')).toBe('wrong');
  });
});

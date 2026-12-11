import { beforeEach, describe, expect, it } from 'vitest';
import { PasskeyNoMatchError } from '../securityTypes';
import { MOCK_TAKEN_GOOGLE_TOKEN, mockSecurityApi, mockSecurityControls } from './securityMock';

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

describe('mock Google linking', () => {
  async function grantFor(action: 'link-google' | 'unlink-google') {
    const check = await mockSecurityApi.startSecurityCheck(action);
    const verified = await mockSecurityApi.verifySecurityCheck(check.challengeId, '1234');
    if (verified.status !== 'verified') throw new Error('code check failed');
    return verified.value;
  }

  it('links and unlinks with a fresh code each time', async () => {
    expect(await mockSecurityApi.getGoogleLink()).toEqual({ linked: false, email: null });

    const grant = await grantFor('link-google');
    const { challengeId } = await mockSecurityApi.startGoogleLink(grant);
    expect(await mockSecurityApi.linkGoogle(grant, challengeId, 'id-token')).toEqual({ linked: true, email: 'ngozi@example.com' });
    expect((await mockSecurityApi.getSecurity()).shortcuts.google).toBe(true);

    await mockSecurityApi.unlinkGoogle(await grantFor('unlink-google'));
    expect(await mockSecurityApi.getGoogleLink()).toEqual({ linked: false, email: null });
  });

  it('needs a code first, and a grant only works once', async () => {
    await expect(mockSecurityApi.startGoogleLink('made-up')).rejects.toMatchObject({ code: 'unauthorized' });
    const grant = await grantFor('link-google');
    await mockSecurityApi.linkGoogle(grant, 'ch', 'id-token');
    await expect(mockSecurityApi.linkGoogle(grant, 'ch', 'id-token')).rejects.toMatchObject({ code: 'unauthorized' });
  });

  it('refuses a Google account linked to someone else', async () => {
    const grant = await grantFor('link-google');
    await expect(mockSecurityApi.linkGoogle(grant, 'ch', MOCK_TAKEN_GOOGLE_TOKEN)).rejects.toMatchObject({ code: 'google-taken' });
    expect(await mockSecurityApi.getGoogleLink()).toEqual({ linked: false, email: null });
  });
});

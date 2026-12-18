// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { googleAuthUrl, googleReturnUrl, parseGoogleReturn, readIdToken } from './googleSignIn';

const token = (claims: object) => `x.${btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(claims)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.y`;

describe('Google sign-in', () => {
  it('asks Google for an ID token with our nonce, coming back to this site', () => {
    const url = new URL(googleAuthUrl({ nonce: 'n1', state: 's1', clientId: 'client' }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ client_id: 'client', response_type: 'id_token', nonce: 'n1', state: 's1', scope: 'openid email profile', prompt: 'select_account', redirect_uri: googleReturnUrl() });
    expect(googleReturnUrl()).toBe(`${window.location.origin}/auth/google`);
  });

  it('reads what Google sent back', () => {
    expect(parseGoogleReturn('#id_token=abc&state=s1')).toEqual({ idToken: 'abc', state: 's1', error: null });
    expect(parseGoogleReturn('#error=access_denied&state=s1')).toEqual({ idToken: null, state: 's1', error: 'access_denied' });
  });

  it('shows the name and email in the token, accents and all', () => {
    expect(readIdToken(token({ name: 'Adébáyọ̀ Okafor', email: 'ade@gmail.com' }))).toEqual({ name: 'Adébáyọ̀ Okafor', email: 'ade@gmail.com' });
    expect(readIdToken(token({ email: 'only@gmail.com' }))).toEqual({ name: 'only@gmail.com', email: 'only@gmail.com' });
    expect(readIdToken('nonsense')).toEqual({ name: '', email: '' });
  });
});

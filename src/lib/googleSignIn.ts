// Google sign-in with our own button (M-58): Google's sign-in page opens in a pop-up, the person
// picks an account, and Google sends a signed ID token back to /auth/google, which hands it to this
// page and closes. our backend checks the token and the nonce; the name and email read here are only
// for showing who picked, never trusted.
// needs every site's /auth/google added as an authorised redirect URI on the Google client

import { GOOGLE_CLIENT_ID } from '@/config';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_MESSAGE = 'glyfa:google';
const POPUP = 'glyfa-google';

/** where Google sends the person back, on this site */
export const googleReturnUrl = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/auth/google`;

export interface GooglePick {
  idToken: string;
  name: string;
  email: string;
}

export interface GoogleReturn {
  type: typeof GOOGLE_MESSAGE;
  state: string;
  idToken: string | null;
  error: string | null;
}

export class GooglePopupBlockedError extends Error {
  constructor() {
    super('The Google window was blocked');
    this.name = 'GooglePopupBlockedError';
  }
}

export class GoogleSignInError extends Error {
  constructor(message = 'Google sign-in did not finish') {
    super(message);
    this.name = 'GoogleSignInError';
  }
}

export function googleAuthUrl({ nonce, state, clientId = GOOGLE_CLIENT_ID }: { nonce: string; state: string; clientId?: string }): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: googleReturnUrl(),
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce,
    state,
    prompt: 'select_account',
  });
  return `${AUTH_URL}?${params.toString()}`;
}

/** the token's name and email. not checked: the backend does that */
export function readIdToken(idToken: string): { name: string; email: string } {
  try {
    const part = idToken.split('.')[1] ?? '';
    const json = decodeURIComponent(
      [...atob(part.replace(/-/g, '+').replace(/_/g, '/'))].map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''),
    );
    const claims = JSON.parse(json) as { name?: string; email?: string };
    return { name: claims.name ?? claims.email ?? '', email: claims.email ?? '' };
  } catch {
    return { name: '', email: '' };
  }
}

/** what came back in /auth/google's address: #id_token=…&state=… or #error=… */
export function parseGoogleReturn(hash: string): Omit<GoogleReturn, 'type'> {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return { state: params.get('state') ?? '', idToken: params.get('id_token'), error: params.get('error') };
}

/**
 * opens the pop-up straight away (browsers only allow it during the tap), then sends it to Google
 * once the nonce has arrived. resolves null when the person closes it
 */
export async function pickGoogleAccount(getNonce: () => Promise<string>): Promise<GooglePick | null> {
  const width = 480;
  const height = 640;
  const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2);
  const popup = window.open('', POPUP, `popup=yes,width=${width},height=${height},left=${left},top=${top}`);
  if (!popup) throw new GooglePopupBlockedError();

  const state = crypto.randomUUID();
  try {
    popup.location.href = googleAuthUrl({ nonce: await getNonce(), state });
  } catch (error) {
    popup.close();
    throw error;
  }

  return new Promise<GooglePick | null>((resolve, reject) => {
    // Google's pages can cut the pop-up off from this one (window.opener and popup.closed stop
    // working), so the answer comes over a same-site channel, and coming back here without one
    // means they closed it
    const channel = new BroadcastChannel(GOOGLE_MESSAGE);
    let gaveUp: number | undefined;
    const done = () => {
      channel.close();
      window.removeEventListener('message', listen);
      window.removeEventListener('focus', back);
      window.clearTimeout(gaveUp);
      window.clearTimeout(limit);
    };
    const answer = (data: GoogleReturn | undefined) => {
      if (data?.type !== GOOGLE_MESSAGE || data.state !== state) return;
      done();
      if (data.error === 'access_denied') resolve(null);
      else if (!data.idToken) reject(new GoogleSignInError(data.error ?? undefined));
      else resolve({ idToken: data.idToken, ...readIdToken(data.idToken) });
    };
    const listen = (event: MessageEvent<GoogleReturn>) => event.origin === window.location.origin && answer(event.data);
    const back = () => {
      window.clearTimeout(gaveUp);
      gaveUp = window.setTimeout(() => {
        done();
        resolve(null);
      }, 2500);
    };
    // the nonce lasts 5 minutes
    const limit = window.setTimeout(() => {
      done();
      resolve(null);
    }, 5 * 60_000);
    channel.onmessage = (event: MessageEvent<GoogleReturn>) => answer(event.data);
    window.addEventListener('message', listen);
    window.addEventListener('focus', back);
  });
}

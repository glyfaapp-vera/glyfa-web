// Google Identity Services for web sign-in. Google hands back a signed ID token (its
// "credential") and our backend verifies it; the browser never trusts Google's profile fields.
// the ID token only comes through Google's own button, so web can't use a custom-styled one.
// each attempt needs a fresh nonce from the backend, so the button is drawn again per challenge

import { GOOGLE_CLIENT_ID } from '@/config';

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/** the looks Google allows: https://developers.google.com/identity/gsi/web/reference/js-reference */
export interface GoogleButtonLook {
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  shape?: 'rectangular' | 'pill';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  /** px, 200 to 400 */
  width?: number;
}

interface IdConfiguration {
  client_id: string;
  nonce: string;
  callback: (response: { credential?: string }) => void;
  auto_select: boolean;
  cancel_on_tap_outside: boolean;
}

interface GoogleId {
  initialize(config: IdConfiguration): void;
  renderButton(parent: HTMLElement, options: GoogleButtonLook & { type: 'standard' }): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

/** false when no client ID is set for this build */
export const googleSignInAvailable = () => GOOGLE_CLIENT_ID !== '';

export class GoogleUnavailableError extends Error {
  constructor(message = 'Google sign-in could not load') {
    super(message);
    this.name = 'GoogleUnavailableError';
  }
}

let loading: Promise<GoogleId> | null = null;

/** adds Google's script once, even when asked for again while it loads; a failed load can be tried again */
export function loadGoogleIdentity(): Promise<GoogleId> {
  const ready = window.google?.accounts?.id;
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else reject(new GoogleUnavailableError());
    };
    script.onerror = () => {
      script.remove();
      reject(new GoogleUnavailableError());
    };
    document.head.append(script);
  }).finally(() => {
    // only a load in progress is shared; once loaded, window.google answers
    loading = null;
  });
  return loading;
}

/**
 * draws Google's button in `parent`. onCredential gets the ID token, signed for `nonce`.
 * the nonce is single-use: after a try, get a new challenge and draw the button again
 */
export async function renderGoogleButton(
  parent: HTMLElement,
  { nonce, onCredential, ...look }: GoogleButtonLook & { nonce: string; onCredential: (idToken: string) => void },
): Promise<void> {
  if (!googleSignInAvailable()) throw new GoogleUnavailableError('No Google client ID is set');
  const id = await loadGoogleIdentity();
  id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    nonce,
    callback: ({ credential }) => {
      if (credential) onCredential(credential);
    },
    auto_select: false,
    cancel_on_tap_outside: true,
  });
  id.renderButton(parent, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', ...look });
}

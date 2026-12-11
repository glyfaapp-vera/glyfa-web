import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config', () => ({ GOOGLE_CLIENT_ID: 'client-1.apps.googleusercontent.com' }));

const { loadGoogleIdentity, renderGoogleButton } = await import('./googleIdentity');

function googleScripts() {
  return [...document.head.querySelectorAll('script')].filter((script) => script.src === 'https://accounts.google.com/gsi/client');
}

let initialize: ReturnType<typeof vi.fn<(config: unknown) => void>>;
let renderButton: ReturnType<typeof vi.fn<(parent: HTMLElement, options: unknown) => void>>;

beforeEach(() => {
  initialize = vi.fn<(config: unknown) => void>();
  renderButton = vi.fn<(parent: HTMLElement, options: unknown) => void>();
});

afterEach(() => {
  delete window.google;
  for (const script of googleScripts()) script.remove();
});

// what Google's script does once it has loaded
function finishLoading() {
  window.google = { accounts: { id: { initialize, renderButton } } };
  googleScripts().at(-1)?.dispatchEvent(new Event('load'));
}

describe('loading Google sign-in', () => {
  it('adds the script once, however many times it is asked for', async () => {
    const first = loadGoogleIdentity();
    const second = loadGoogleIdentity();
    expect(googleScripts()).toHaveLength(1);
    finishLoading();
    await expect(first).resolves.toBe(window.google?.accounts?.id);
    await expect(second).resolves.toBe(window.google?.accounts?.id);
  });

  it('can try again after the script fails to load', async () => {
    const failed = loadGoogleIdentity();
    googleScripts()[0]?.dispatchEvent(new Event('error'));
    await expect(failed).rejects.toMatchObject({ name: 'GoogleUnavailableError' });
    expect(googleScripts()).toHaveLength(0);

    const retry = loadGoogleIdentity();
    finishLoading();
    await expect(retry).resolves.toBeDefined();
  });
});

describe("Google's button", () => {
  it('is set up with the client ID and the backend nonce, and passes the ID token on', async () => {
    window.google = { accounts: { id: { initialize, renderButton } } };
    const parent = document.createElement('div');
    const onCredential = vi.fn();

    await renderGoogleButton(parent, { nonce: 'nonce-1', onCredential, width: 320 });

    expect(initialize).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: 'client-1.apps.googleusercontent.com', nonce: 'nonce-1', auto_select: false }),
    );
    expect(renderButton).toHaveBeenCalledWith(parent, expect.objectContaining({ type: 'standard', width: 320 }));

    const [config] = initialize.mock.calls[0] ?? [];
    const { callback } = config as { callback: (response: { credential?: string }) => void };
    callback({ credential: 'id-token' });
    callback({});
    expect(onCredential).toHaveBeenCalledTimes(1);
    expect(onCredential).toHaveBeenCalledWith('id-token');
  });
});

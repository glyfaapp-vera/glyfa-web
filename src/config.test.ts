import { describe, expect, it, vi } from 'vitest';

// config.ts reads the environment once, when it loads, so each case loads it fresh.
async function loadConfig() {
  vi.resetModules();
  return import('./config');
}

describe('config', () => {
  it('uses mock data unless VITE_USE_MOCK_API is exactly "false"', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', '');
    expect((await loadConfig()).USE_MOCK_API).toBe(true);
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
    expect((await loadConfig()).USE_MOCK_API).toBe(true);
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    expect((await loadConfig()).USE_MOCK_API).toBe(false);
  });

  it('drops a trailing slash from the API address', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.glyfa.app/');
    expect((await loadConfig()).API_URL).toBe('https://api.glyfa.app');
  });
});

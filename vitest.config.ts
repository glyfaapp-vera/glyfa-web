import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

// pin TZ so date tests pass on any machine/CI. workers inherit it
process.env.TZ = 'Africa/Lagos';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // for localStorage, sessionStorage, fetch
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    // a developer's .env.local (real API, mock off) mustn't change what the tests see
    env: { VITE_API_URL: '', VITE_USE_MOCK_API: 'true' },
  },
});

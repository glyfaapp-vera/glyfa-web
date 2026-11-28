import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

// Pin the time zone, so date formatting gives the same result on every computer
// (and on a CI server in another country). Test workers inherit this.
process.env.TZ = 'Africa/Lagos';

// Tests for the app's logic (no screens). Run with `npm test`.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // A browser-like window, so localStorage, sessionStorage and fetch behave as in the app.
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
});

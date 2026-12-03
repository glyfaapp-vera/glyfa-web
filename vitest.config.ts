import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

// fixed TZ so date tests behave the same everywhere
process.env.TZ = 'Africa/Lagos';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    // ignore whatever is in .env.local
    env: { VITE_API_URL: '', VITE_USE_MOCK_API: 'true' },
  },
});

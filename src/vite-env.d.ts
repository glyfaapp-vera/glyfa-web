/// <reference types="vite/client" />

// set in .env.local, or the host's env settings in prod
interface ImportMetaEnv {
  /** API base URL, no trailing slash */
  readonly VITE_API_URL?: string;
  /** "false" = real backend, anything else = mock */
  readonly VITE_USE_MOCK_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

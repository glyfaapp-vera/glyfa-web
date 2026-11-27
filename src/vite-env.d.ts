/// <reference types="vite/client" />

// Environment variables the app reads (set in .env.local or the hosting dashboard).
interface ImportMetaEnv {
  /** Base URL of the glyfa API, e.g. https://api.glyfa.app */
  readonly VITE_API_URL?: string;
  /** "false" to use the real backend; anything else uses the mock API. */
  readonly VITE_USE_MOCK_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

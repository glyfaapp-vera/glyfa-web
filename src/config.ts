// App settings read from environment variables (.env.local / hosting dashboard).
// Vite only exposes variables that start with VITE_.

/** Base URL of the glyfa API, e.g. https://api.glyfa.app (no trailing slash). */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

/**
 * Use the built-in mock API instead of the real backend. On unless explicitly set to
 * "false", so the app keeps working before the backend exists.
 */
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false';

/** How long to wait for the API before giving up, in ms. */
export const API_TIMEOUT_MS = 15_000;

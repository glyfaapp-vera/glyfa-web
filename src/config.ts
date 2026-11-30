// env config (.env.local or the hosting dashboard). Vite only exposes VITE_* vars

/** no trailing slash, e.g. https://api.glyfa.app */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

// mock unless explicitly "false", so the app works before the backend exists
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false';

export const API_TIMEOUT_MS = 15_000;

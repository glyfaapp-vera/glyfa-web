// Vite only exposes VITE_* vars

/** no trailing slash */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

// mocks stay on unless explicitly turned off
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false';

export const API_TIMEOUT_MS = 15_000;

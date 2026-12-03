// which parts of the backend are live on staging. With VITE_USE_MOCK_API=false a part only talks to
// the real API once it's marked true here; the rest stay on their mocks so every screen keeps working.
// Flip a part to true (and check its *Real.ts against the Swagger docs) as the backend ships it.

import { USE_MOCK_API } from '@/config';

export const BACKEND_LIVE = {
  /** sign up, sign in, sessions (M-01) */
  auth: true,
  /** "can't get the code" and account recovery */
  recovery: false,
  /** business profile and the trade list (M-02) */
  business: true,
  home: false,
  /** passkeys and app unlock */
  security: false,
  team: false,
  payout: false,
  services: false,
  bookings: false,
  /** working hours, breaks and days off (M-16) */
  availability: false,
} as const;

export type BackendPart = keyof typeof BACKEND_LIVE;

/** true when this part should use the real backend */
export function isLive(part: BackendPart): boolean {
  return !USE_MOCK_API && BACKEND_LIVE[part];
}

// parts of the backend that are live. only matters with VITE_USE_MOCK_API=false,
// anything still false stays on its mock. check the *Real.ts against Swagger when flipping

import { USE_MOCK_API } from '@/config';

export const BACKEND_LIVE = {
  /** sign up, sign in, sessions */
  auth: true,
  /** account recovery */
  recovery: false,
  /** business profile and trades */
  business: true,
  home: false,
  /** passkeys and app unlock */
  security: false,
  team: false,
  /** the activity log (M-46) */
  activity: true,
  /** backup owner and takeover requests (X-04) */
  backupOwner: true,
  payout: false,
  services: true,
  /** customer list, import, consent and marketing list. consent from a booking stays mock */
  customers: true,
  bookings: false,
  /** the customer's booking flow (C-01 to C-07): /customer-booking, /business/public, /payments */
  customerBooking: true,
  /** the customer's own booking from their link: change, cancel, confirm a job, rebook, contact choices (C-10, C-12, C-14, X-05.1). not in the API yet */
  customerVisits: false,
  /** full days' waitlists (M-21): joining with a code and the owner's list. taking an offered time isn't connected yet */
  waitlist: true,
  /** stock and what each service uses (M-07, M-12). not in the API yet */
  stock: false,
  /** booking messages and customers' contact choices (M-40, X-05). not in the API yet */
  messages: false,
  /** hours, breaks, days off */
  availability: false,
  /** the landing page's business and user counts (GET /stats) */
  stats: true,
  /** the landing page's plans (GET /plans, proposed; not in the API yet) */
  pricing: false,
} as const;

export type BackendPart = keyof typeof BACKEND_LIVE;

export function isLive(part: BackendPart): boolean {
  return !USE_MOCK_API && BACKEND_LIVE[part];
}

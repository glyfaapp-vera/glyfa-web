// errors are thrown as AuthApiError so screens can use requestErrorMessage

import type { Page } from '@/lib/paging';

export const BUSINESS_NAME_MAX_LENGTH = 50;
export const LOGO_MAX_BYTES = 5 * 1024 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg'] as const;

/** from GET /services */
export interface Trade {
  id: string;
  name: string;
  description: string;
  slug: string;
}

/** catch-all trade, the owner's own wording goes in alternateTrade */
export const OTHER_TRADE_SLUG = 'others';

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export interface DayHours {
  open: boolean;
  /** 24h "HH:MM" */
  opens: string;
  closes: string;
}

export type OpeningHours = Record<Weekday, DayHours>;

export interface BusinessLocation {
  /** town or area */
  area: string;
  /** optional */
  landmark: string;
  /**
   * only the state saved at sign-up, shown as the area. it counts as set, like the backend's
   * completeness, but isn't sent back on save until the person edits the location
   */
  fromSignUp?: boolean;
}

export type BusinessLogo =
  | { kind: 'photo'; fileId: string; url: string }
  /** owner skipped the upload */
  | { kind: 'initials' };

/** null = not set yet */
export interface BusinessProfile {
  name: string | null;
  trade: string | null;
  location: BusinessLocation | null;
  hours: OpeningHours | null;
  logo: BusinessLogo | null;
}

export type BusinessRole = 'owner' | 'staff';

export interface ProfileViewer {
  role: BusinessRole;
  displayName: string;
}

export interface BusinessProfileState {
  profile: BusinessProfile;
  viewer: ProfileViewer;
  ownerName: string;
  /** null until the public booking page exists */
  bookingPageUrl: string | null;
}

export interface ProfileChange {
  id: string;
  summary: string;
  actorName: string;
  actorRole: BusinessRole;
  /** ISO 8601 */
  at: string;
}

export interface SavedProfile {
  profile: BusinessProfile;
  savedAt: string;
  savedBy: { name: string; role: BusinessRole };
}

export interface BusinessApi {
  /** works before sign-in */
  listTrades(): Promise<Trade[]>;
  getProfile(): Promise<BusinessProfileState>;
  /** saves the whole profile, the server logs each material change */
  saveProfile(profile: BusinessProfile): Promise<SavedProfile>;
  /** onProgress gets 0..1 */
  uploadLogo(file: File, onProgress?: (fraction: number) => void): Promise<{ fileId: string; url: string }>;
  /** newest first, one page at a time */
  getProfileHistory(input: { page: number }): Promise<Page<ProfileChange>>;
}

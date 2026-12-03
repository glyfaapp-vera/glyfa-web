// shared by mock and real, both implement BusinessApi so tsc catches drift
//
// M-02 business profile. Failures are thrown as AuthApiError (network, timeout, server...)
// so screens can reuse requestErrorMessage.

export const BUSINESS_NAME_MAX_LENGTH = 50;
export const LOGO_MAX_BYTES = 5 * 1024 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg'] as const;

/** one entry in the backend's trade list (GET /services on staging) */
export interface Trade {
  id: string;
  name: string;
  description: string;
  slug: string;
}

/** the backend's catch-all trade; the owner's own words go in alternateTrade */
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
  /** town or area, e.g. "Lekki" */
  area: string;
  /** street or landmark, optional */
  landmark: string;
}

export type BusinessLogo =
  | { kind: 'photo'; fileId: string; url: string }
  /** owner chose to skip, booking page shows initials */
  | { kind: 'initials' };

/** null = not set yet, shown as "To do" */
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
  /** owner's display name, for the staff "managed by" screen */
  ownerName: string;
  /** null until the public booking page exists */
  bookingPageUrl: string | null;
}

export interface ProfileChange {
  id: string;
  /** e.g. "Opening hours changed" */
  summary: string;
  actorName: string;
  actorRole: BusinessRole;
  /** ISO 8601 */
  at: string;
}

export interface SavedProfile {
  profile: BusinessProfile;
  /** the change record for this save */
  savedAt: string;
  savedBy: { name: string; role: BusinessRole };
}

export interface BusinessApi {
  /** trades to pick from, including the "Others" catch-all. works before sign-in */
  listTrades(): Promise<Trade[]>;
  getProfile(): Promise<BusinessProfileState>;
  /** publishes the whole profile, the server records each material change */
  saveProfile(profile: BusinessProfile): Promise<SavedProfile>;
  /** onProgress gets 0 to 1 as the file goes up */
  uploadLogo(file: File, onProgress?: (fraction: number) => void): Promise<{ fileId: string; url: string }>;
  /** newest first */
  getProfileHistory(): Promise<ProfileChange[]>;
}

// the list of business owners waiting for glyfa to open where they work (/waitlist).
// not the customer waitlist for a full day (M-21, waitlistTypes.ts)

export type LaunchTrade = 'hair' | 'barbing' | 'tailoring' | 'makeup' | 'nails' | 'other';

export interface LaunchEntry {
  id: string;
  /** E.164 */
  phone: string;
  /** the number was on the list before this */
  alreadyJoined: boolean;
}

export interface LaunchDetails {
  trade: LaunchTrade | null;
  /** as typed, "Lekki, Lagos" */
  area: string;
}

export interface LaunchWaitlistApi {
  /** adds the number and texts it. joining twice is fine: alreadyJoined says so, and no text goes out */
  join(phone: string): Promise<LaunchEntry>;
  /** optional, after joining */
  saveDetails(id: string, details: LaunchDetails): Promise<void>;
}

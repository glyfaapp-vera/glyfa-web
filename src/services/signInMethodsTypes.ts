// M-58.5: the ways into an account. the phone number is always there and always main; Apple and
// Google are shortcuts. every change needs a fresh phone code first. TODO(backend): Apple has no
// endpoints, and the backend keeps no linked or last-used dates for Google

import type { VerifyOtpResult } from './authTypes';
import type { SecurityCheck } from './securityTypes';

export type LinkKind = 'apple' | 'google';

export interface LinkedMethod {
  /** the Google account's email; Apple shares none */
  account: string | null;
  /** ISO 8601. null when the backend doesn't say */
  linkedAt: string | null;
  lastUsedAt: string | null;
}

export interface SignInMethods {
  /** E.164 */
  phone: string;
  apple: LinkedMethod | null;
  google: LinkedMethod | null;
}

export interface SignInMethodsApi {
  /** the shortcuts this build offers */
  kinds: readonly LinkKind[];
  getMethods(): Promise<SignInMethods>;
  /** sends a phone code for one link or unlink. WhatsApp unless 'sms' is asked for */
  startCheck(kind: LinkKind, change: 'link' | 'unlink', channel?: 'whatsapp' | 'sms'): Promise<SecurityCheck>;
  /** verified value is the one-time grant for that change */
  verifyCheck(challengeId: string, code: string): Promise<VerifyOtpResult<string>>;
  /**
   * opens the provider's pop-up straight away, so call it from a press. null when they closed it.
   * throws AuthApiError 'google-taken' when that Google account is on another glyfa account
   */
  link(kind: LinkKind, grant: string): Promise<SignInMethods | null>;
  unlink(kind: LinkKind, grant: string): Promise<SignInMethods>;
}

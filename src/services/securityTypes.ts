// on web, face or fingerprint unlock is a platform passkey. all shortcuts are opt-in

import type { GoogleChallenge, VerifyOtpResult } from './authTypes';

// same length as sign-in codes
export { OTP_LENGTH as UNLOCK_CODE_LENGTH } from './authTypes';

export type ShortcutKind = 'passkey' | 'google' | 'apple';

export interface SecurityState {
  shortcuts: Record<ShortcutKind, boolean>;
  /** setup prompt is shown once, after the first sign-in */
  setupSeen: boolean;
  displayName: string;
  businessName: string;
  /** "0803 *** 2233" */
  maskedPhone: string;
}

export interface EndedSession {
  deviceName: string;
  /** ISO 8601 */
  endedAt: string;
  actorName: string;
  actorRole: 'owner' | 'staff';
}

/** failed check or dismissed prompt */
export class PasskeyNoMatchError extends Error {
  constructor() {
    super('Passkey check did not pass');
    this.name = 'PasskeyNoMatchError';
  }
}

/** a passkey added on this account (one per device or password manager) */
export interface Passkey {
  id: string;
  /** "MacBook Touch ID" */
  name: string;
  /** synced across devices by the password manager */
  backedUp: boolean;
  /** ISO 8601 */
  createdAt: string;
  lastUsedAt: string | null;
}

/** changes that need a fresh phone code first */
export type SecurityAction = 'add-passkey' | 'remove-passkey' | 'link-google' | 'unlink-google';

export interface SecurityCheck {
  challengeId: string;
  channel: 'whatsapp' | 'sms';
  /** ISO 8601 */
  expiresAt: string;
}

export interface SecurityApi {
  getSecurity(): Promise<SecurityState>;
  /** enabling 'passkey' registers one for this device */
  setShortcut(kind: ShortcutKind, enabled: boolean): Promise<SecurityState>;
  markSetupSeen(): Promise<void>;
  unlockWithPasskey(): Promise<void>;
  sendUnlockCode(channel?: 'whatsapp' | 'sms'): Promise<{ channel: 'whatsapp' | 'sms' }>;
  verifyUnlockCode(code: string): Promise<'ok' | 'wrong'>;
  /** also logged as a security incident */
  endSessionAndLog(sessionId: string): Promise<EndedSession>;

  // passkeys on the account. adding or removing one needs a phone code first:
  // startSecurityCheck -> verifySecurityCheck gives a one-time grant for that one change
  listPasskeys(): Promise<Passkey[]>;
  /** WhatsApp unless 'sms' is asked for */
  startSecurityCheck(action: SecurityAction, channel?: 'whatsapp' | 'sms'): Promise<SecurityCheck>;
  /** verified value is the grant to pass to addPasskey or removePasskey */
  verifySecurityCheck(challengeId: string, code: string): Promise<VerifyOtpResult<string>>;
  /** shows the browser's passkey prompt; throws PasskeyNoMatchError if dismissed */
  addPasskey(grant: string, name?: string): Promise<Passkey>;
  removePasskey(passkeyId: string, grant: string): Promise<void>;

  // Google sign-in linked to this account. linking takes a 'link-google' grant, unlinking an
  // 'unlink-google' one. linking never merges accounts; phone sign-in always stays
  getGoogleLink(): Promise<GoogleLink>;
  /** a nonce for Google's sign-in pop-up, for this grant */
  startGoogleLink(grant: string): Promise<GoogleChallenge>;
  /** throws AuthApiError 'google-taken' when that Google account is on another glyfa account */
  linkGoogle(grant: string, challengeId: string, idToken: string): Promise<GoogleLink>;
  unlinkGoogle(grant: string): Promise<void>;
}

export interface GoogleLink {
  linked: boolean;
  /** the Google account's email, null when not linked */
  email: string | null;
}

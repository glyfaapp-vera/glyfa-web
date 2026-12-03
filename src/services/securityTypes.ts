// on web, face or fingerprint unlock is a platform passkey. all shortcuts are opt-in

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
}

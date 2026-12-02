// shared by mock and real, both implement SecurityApi so tsc catches drift
//
// M-57 biometric or passkey unlock. On web, "Face ID or fingerprint" is a passkey held by the
// device (Touch ID, Windows Hello, Android fingerprint). The phone number stays the base of the
// account; every shortcut is optional and off until the owner turns it on.

// codes are 4 digits everywhere, same as sign-up and sign-in (confirmed 2 Dec; the M-57 design shows 6)
export { OTP_LENGTH as UNLOCK_CODE_LENGTH } from './authTypes';

export type ShortcutKind = 'passkey' | 'google' | 'apple';

export interface SecurityState {
  shortcuts: Record<ShortcutKind, boolean>;
  /** "Make sign-in quick" is shown once, after the first sign-in */
  setupSeen: boolean;
  /** greeting on the unlock screen */
  displayName: string;
  businessName: string;
  /** "0803 *** 2233", where unlock codes go */
  maskedPhone: string;
}

export interface EndedSession {
  deviceName: string;
  /** ISO 8601 */
  endedAt: string;
  actorName: string;
  actorRole: 'owner' | 'staff';
}

/** thrown by unlockWithPasskey when the face or finger doesn't match, or the prompt is dismissed */
export class PasskeyNoMatchError extends Error {
  constructor() {
    super('Passkey check did not pass');
    this.name = 'PasskeyNoMatchError';
  }
}

export interface SecurityApi {
  getSecurity(): Promise<SecurityState>;
  /** turning the passkey on registers one for this device (the browser asks for face or finger) */
  setShortcut(kind: ShortcutKind, enabled: boolean): Promise<SecurityState>;
  markSetupSeen(): Promise<void>;
  /** throws PasskeyNoMatchError when the check doesn't pass */
  unlockWithPasskey(): Promise<void>;
  sendUnlockCode(channel?: 'whatsapp' | 'sms'): Promise<{ channel: 'whatsapp' | 'sms' }>;
  verifyUnlockCode(code: string): Promise<'ok' | 'wrong'>;
  /** ends another session and logs it as an incident, with device, time and actor */
  endSessionAndLog(sessionId: string): Promise<EndedSession>;
}

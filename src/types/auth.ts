// UI and flow state for the auth screens

export type FlowName = 'signup' | 'signin' | 'recovery';

export type SignUpStep =
  | 'welcome'
  | 'phone'
  | 'otp'
  | 'about'
  | 'business'
  | 'ready';

export type SignInStep =
  | 'phone'
  | 'otp'
  | 'signed-in'
  /** staff only: this account is signed in on another phone */
  | 'other-phone'
  | 'devices'
  /** M-58.4: no glyfa account has that Google account linked */
  | 'google-unlinked'
  /** M-58.3: starting an account from that Google account. mock only */
  | 'google-number';

export type RecoveryStep =
  | 'cant-get-code'
  | 'overview'
  | 'new-number'
  | 'proof'
  | 'under-review'
  | 'more-proof'
  | 'confirm-otp'
  | 'back-in'
  | 'decision-log'
  | 'not-approved';

// flow and step paired so combos like signin + 'business' can't exist
export type FlowState =
  | { flow: 'signup'; step: SignUpStep }
  | { flow: 'signin'; step: SignInStep }
  | { flow: 'recovery'; step: RecoveryStep };

export type OtpChannel = 'whatsapp' | 'sms';

/** handoff from sign up / sign in into recovery */
export interface RecoveryEntry {
  /** E.164, the number the user can't get codes on */
  phone: string;
  startAt: 'cant-get-code' | 'overview';
  /** code screen path for "Back" / "Try WhatsApp again" */
  returnTo: string;
}

// send-failed = code never delivered (provider/network), not a wrong code
export type OtpErrorState = 'none' | 'wrong' | 'locked' | 'expired' | 'send-failed';

export interface SignUpFormData {
  /** E.164, e.g. +2348012345678 */
  phone: string;
  fullName: string;
  displayName: string;
  businessName: string;
  /** a trade name from the backend's list, or what the owner typed under "Other" */
  trade: string;
  /** state, from LOCATIONS */
  location: string;
}

export interface DeviceSession {
  id: string;
  /** e.g. "iPhone", "Chrome on Windows" */
  deviceName: string;
  /** laptops and desktops are both "computer", browsers can't tell them apart */
  deviceType: 'phone' | 'tablet' | 'computer';
  /** null if the server can't resolve it */
  location: string | null;
  /** ISO 8601 */
  lastActiveAt: string;
  isCurrent: boolean;
}

export type ProofItemId = 'id-photo' | 'selfie-id' | 'workplace' | 'customer';

export interface ProofItemDefinition {
  id: ProofItemId;
  title: string;
  description: string;
}

export type ProofStatus = 'empty' | 'uploading' | 'added' | 'failed';

// per-item upload status, lives in component state
export type ProofState = Record<ProofItemId, ProofStatus>;

// closed carries no data. field names match FeedbackModal's props
export type FeedbackState =
  | { open: false }
  | {
      open: true;
      variant: 'success' | 'error';
      title: string;
      description: string;
      primaryLabel?: string;
    };

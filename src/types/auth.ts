// UI / flow state types for the auth screens.
// API request/response types will live separately (e.g. types/api.ts)
// once the backend contract is agreed.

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
  | 'devices';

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

/**
 * The active flow and its current step, tied together so impossible
 * combinations (e.g. signin + 'business') can't be represented.
 */
export type FlowState =
  | { flow: 'signup'; step: SignUpStep }
  | { flow: 'signin'; step: SignInStep }
  | { flow: 'recovery'; step: RecoveryStep };

export type OtpChannel = 'whatsapp' | 'sms';

/** How a flow hands over to recovery: the number in trouble, and which recovery screen to open. */
export interface RecoveryEntry {
  /** E.164 number the user can't get codes on. */
  phone: string;
  startAt: 'cant-get-code' | 'overview';
  /** Address of the code screen to return to ("Back", "Try WhatsApp again"). */
  returnTo: string;
}

/**
 * 'send-failed' covers the code never being delivered (provider/network error),
 * which is different from the user entering a wrong code.
 */
export type OtpErrorState = 'none' | 'wrong' | 'locked' | 'expired' | 'send-failed';

export interface SignUpFormData {
  /** E.164 format, e.g. +2348012345678 */
  phone: string;
  fullName: string;
  displayName: string;
  businessName: string;
  /** Called "trade" in GBO-15. Free text for now; may become a list later. */
  trade: string;
  location: string;
}

export interface DeviceSession {
  id: string;
  /** Friendly name, e.g. "iPhone", "Samsung Galaxy A14", "Chrome on Windows" */
  deviceName: string;
  /** Picks the icon. Laptops and desktops are both "computer" (browsers can't tell them apart). */
  deviceType: 'phone' | 'tablet' | 'computer';
  /** null when the server can't resolve a location */
  location: string | null;
  /** ISO 8601 timestamp from the server; format it in the UI */
  lastActiveAt: string;
  isCurrent: boolean;
}

export type ProofItemId = 'id-photo' | 'selfie-id' | 'workplace' | 'customer';

/** Static content for a proof item. The list itself belongs in data/copy.ts. */
export interface ProofItemDefinition {
  id: ProofItemId;
  title: string;
  description: string;
}

export type ProofStatus = 'empty' | 'uploading' | 'added' | 'failed';

/** Per-item upload status, kept in component state separately from the static content. */
export type ProofState = Record<ProofItemId, ProofStatus>;

/**
 * Closed state carries no data, so you never need placeholder titles.
 * Field names match FeedbackModal's props (description, primaryLabel).
 */
export type FeedbackState =
  | { open: false }
  | {
      open: true;
      variant: 'success' | 'error';
      title: string;
      description: string;
      primaryLabel?: string;
    };

// M-41 in-app alerts. TODO(backend): nothing in Swagger yet. owners see the whole business, staff
// only their own bookings

export type AlertKind = 'booked' | 'cancelled' | 'move-request' | 'moved' | 'paid';

export interface Alert {
  id: string;
  kind: AlertKind;
  /** ISO 8601 */
  at: string;
  read: boolean;
  /** waits on the owner: a slot to fill, a move to answer */
  needsYou: boolean;
  customer: { name: string; phone: string | null };
  service: string;
  staffName: string;
  /** the visit, ISO 8601 */
  startsAt: string;
  endsAt: string;
  /** a move: where it was before */
  wasStartsAt?: string;
  /** naira: the deposit paid, or kept after a cancellation */
  amount?: number;
  /** a cancelled visit's deposit stays with the business */
  depositKept?: boolean;
  /** the owner moved it, for staff */
  movedBy?: string;
}

export type AlertFilter = 'all' | 'needs' | 'money';

export interface AlertSettings {
  types: { bookings: boolean; changes: boolean; money: boolean; summary: boolean };
  channels: { app: boolean; whatsapp: boolean; sms: boolean };
  /** "HH:MM" */
  quiet: { from: string; to: string };
}

export type SlotAudience = 'waitlist' | 'past' | 'link';

export interface SlotOffer {
  waitlist: number;
  past: number;
}

export interface AlertsApi {
  /** newest first. staff get their own only */
  list(): Promise<Alert[]>;
  setRead(ids: string[], read: boolean): Promise<void>;
  getSettings(): Promise<AlertSettings>;
  saveSettings(settings: AlertSettings): Promise<AlertSettings>;
  /** who a freed slot could be offered to. owner only */
  getSlotOffer(alertId: string): Promise<SlotOffer>;
  /** sends the offer; the first to accept gets it. how many it went to */
  offerSlot(alertId: string, audience: Exclude<SlotAudience, 'link'>): Promise<number>;
}

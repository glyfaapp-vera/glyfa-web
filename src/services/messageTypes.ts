// booking messages (M-40) and how each customer wants to hear from the business (X-05). messages go
// on WhatsApp, or by SMS when WhatsApp fails. changes and cancellations always send; the customer's
// own choices can't be changed by the owner. times are ISO 8601

export type MessageKind = 'confirmed' | 'day-before' | 'two-hours' | 'changed' | 'thank-you' | 'miss-you';

/** the ones that can't be turned off */
export const ALWAYS_SENT: readonly MessageKind[] = ['confirmed', 'changed'];

export type Channel = 'whatsapp' | 'sms';

export interface MessageSetting {
  kind: MessageKind;
  /** always true for the ones that always send */
  on: boolean;
  /** the wording, with {Name}, {Time}, {Service}, {Staff} and {Change or cancel link} filled in when it's sent */
  whatsapp: string;
  sms: string;
  /** the owner changed glyfa's wording */
  custom: boolean;
}

export interface MessageAllowance {
  used: number;
  limit: number;
  /** "YYYY-MM-DD", the first of next month */
  resetsOn: string;
}

export interface MessageSettings {
  allowance: MessageAllowance;
  messages: MessageSetting[];
}

export type DeliveryStatus = 'sent' | 'delivered' | 'read' | 'failed';

/** one message sent about a visit (M-40.3) */
export interface SentMessage {
  id: string;
  kind: MessageKind;
  sentAt: string;
  channel: Channel;
  status: DeliveryStatus;
  /** WhatsApp didn't reach them, so it went by SMS: when that was delivered */
  fellBackAt: string | null;
}

/** what the customer chose (X-05.1). booking changes always send */
export interface ContactPrefs {
  channel: Channel;
  reminders: boolean;
  offers: boolean;
}

/** the owner's read-only view of a customer's choices (X-05.2) */
export interface CustomerPrefs extends ContactPrefs {
  setAt: string;
  /** when they last turned offers off; null if they never had them on */
  offersOffAt: string | null;
  last: { kind: MessageKind; status: DeliveryStatus } | null;
}

export interface MessageApi {
  /** owner only */
  getSettings(): Promise<MessageSettings>;
  /** 'conflict' for one that always sends */
  setOn(kind: MessageKind, on: boolean): Promise<MessageSetting>;
  saveWording(kind: MessageKind, wording: { whatsapp: string; sms: string }): Promise<MessageSetting>;
  resetWording(kind: MessageKind): Promise<MessageSetting>;
  /** M-40.3 */
  listSent(visitId: string): Promise<SentMessage[]>;
  /** X-05.2 desktop: what went out about their latest visit that had messages. null when nothing has */
  listSentToCustomer(customerId: string): Promise<{ visit: { startsAt: string; service: string; staffName: string }; sent: SentMessage[] } | null>;
  /** X-05.2. null until the customer chooses */
  getCustomerPrefs(customerId: string): Promise<CustomerPrefs | null>;
}

/** how long a message can be */
export const MAX_LENGTH: Record<Channel, number> = { whatsapp: 300, sms: 160 };

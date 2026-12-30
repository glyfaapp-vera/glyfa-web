// booking messages and customers' choices, kept in localStorage. Ada (c1) chose WhatsApp with
// reminders and no offers, as X-05.2 draws it; everyone else hasn't chosen yet

import { defaultWording } from '@/data/messageCopy';
import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import { ALWAYS_SENT, type ContactPrefs, type CustomerPrefs, type MessageApi, type MessageKind, type MessageSetting, type SentMessage } from '../messageTypes';
import { MOCK_CALENDAR_BOOKINGS } from './availabilityMock';
import { mockBusinessControls, mockPublishedProfile } from './businessMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const KINDS: readonly MessageKind[] = ['confirmed', 'day-before', 'two-hours', 'changed', 'thank-you', 'miss-you'];
const SETTINGS_KEY = 'glyfa.mock.messages';
const PREFS_KEY = 'glyfa.mock.contactPrefs';
const USED_KEY = 'glyfa.mock.messagesUsed';
const DAY = 86_400_000;

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // it just won't survive a reload
  }
}

const businessName = () => mockPublishedProfile().name ?? 'My business';

/** wording saved before a rename: {Change link} (29 Dec), and the change link in thank you and we miss you, which got their own (30 Dec) */
const renamed = (kind: MessageKind, text: string | undefined) => {
  const named = text?.replaceAll('{Change link}', '{Change or cancel link}');
  return kind === 'thank-you' || kind === 'miss-you' ? named?.replaceAll('{Change or cancel link}', '{Book again link}') : named;
};

type Stored = Partial<Record<MessageKind, Partial<Omit<MessageSetting, 'kind'>>>>;

function settingOf(kind: MessageKind, stored: Stored = read<Stored>(SETTINGS_KEY, {})): MessageSetting {
  const saved = stored[kind] ?? {};
  const wording = defaultWording(kind, businessName());
  return {
    kind,
    on: ALWAYS_SENT.includes(kind) ? true : (saved.on ?? (kind !== 'thank-you' && kind !== 'miss-you')),
    whatsapp: renamed(kind, saved.whatsapp) ?? wording.whatsapp,
    sms: renamed(kind, saved.sms) ?? wording.sms,
    custom: saved.custom ?? false,
  };
}

function save(kind: MessageKind, change: Partial<Omit<MessageSetting, 'kind'>>): MessageSetting {
  const stored = read<Stored>(SETTINGS_KEY, {});
  write(SETTINGS_KEY, { ...stored, [kind]: { ...stored[kind], ...change } });
  return settingOf(kind);
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

/** the first of next month */
function resetsOn(now = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
}

interface StoredPrefs extends ContactPrefs {
  setAt: string;
  offersOffAt: string | null;
}

/** Ada set hers eight weeks ago and turned offers off then */
function seededPrefs(): Record<string, StoredPrefs> {
  const at = new Date(Date.now() - 56 * DAY).toISOString();
  return { c1: { channel: 'whatsapp', reminders: true, offers: false, setAt: at, offersOffAt: at } };
}

const allPrefs = () => read<Record<string, StoredPrefs>>(PREFS_KEY, seededPrefs());

export function mockPrefsOf(customerId: string | null): StoredPrefs | null {
  return customerId ? (allPrefs()[customerId] ?? null) : null;
}

export function mockSavePrefs(customerId: string, prefs: ContactPrefs) {
  const all = allPrefs();
  const before = all[customerId];
  const now = new Date().toISOString();
  const offersOffAt = !prefs.offers && (before?.offers ?? false) !== prefs.offers ? now : prefs.offers ? null : (before?.offersOffAt ?? null);
  write(PREFS_KEY, { ...all, [customerId]: { ...prefs, setAt: now, offersOffAt } });
}

/** what went out about a visit by now: the confirmation, then the reminders their choices allow */
export function mockSentFor(booking: CalendarBooking, customerId: string | null, now = Date.now()): SentMessage[] {
  const prefs = mockPrefsOf(customerId);
  const start = Date.parse(booking.startsAt);
  const sent: SentMessage[] = [];
  const add = (kind: MessageKind, at: number, status: SentMessage['status'], fellBack = false) => {
    if (at > now) return;
    sent.push({ id: `${booking.id}-${kind}`, kind, sentAt: new Date(at).toISOString(), channel: fellBack || prefs?.channel === 'sms' ? 'sms' : 'whatsapp', status, fellBackAt: fellBack ? new Date(at + 60_000).toISOString() : null });
  };
  const booked = new Date(start - 2 * DAY);
  booked.setHours(14, 14, 0, 0);
  add('confirmed', booked.getTime(), 'read');
  const settings = read<Stored>(SETTINGS_KEY, {});
  if (prefs?.reminders !== false) {
    const eve = new Date(start - DAY);
    eve.setHours(18, 0, 0, 0);
    if (settingOf('day-before', settings).on) add('day-before', eve.getTime(), 'read');
    // the sample shows a WhatsApp miss on Ada's visits, sent by SMS instead
    if (settingOf('two-hours', settings).on) add('two-hours', start - 2 * 3_600_000, 'delivered', booking.customerFirstName === 'Ada');
  }
  return sent;
}

/** the mock's customer behind a calendar first name, for preferences */
export const MOCK_CUSTOMER_IDS: Record<string, string> = { Ada: 'c1', Tola: 'c2', Funke: 'c3', Kemi: 'c10' };

export const mockMessageControls = {
  /** for the running-low state (M-40.4) */
  setUsed(used: number) {
    write(USED_KEY, used);
  },
};

export const mockMessageApi: MessageApi = {
  async getSettings() {
    await wait(350);
    ownerOnly();
    const stored = read<Stored>(SETTINGS_KEY, {});
    return { allowance: { used: read<number>(USED_KEY, 188), limit: 500, resetsOn: resetsOn() }, messages: KINDS.map((kind) => settingOf(kind, stored)) };
  },

  async setOn(kind, on) {
    await wait(300);
    ownerOnly();
    if (ALWAYS_SENT.includes(kind)) throw new AuthApiError('conflict', 'This message always sends');
    return save(kind, { on });
  },

  async saveWording(kind, { whatsapp, sms }) {
    await wait(450);
    ownerOnly();
    if (!whatsapp.trim() || !sms.trim()) throw new AuthApiError('server', 'A message can’t be empty');
    if (whatsapp.length > 300 || sms.length > 160) throw new AuthApiError('server', 'That message is too long');
    return save(kind, { whatsapp: whatsapp.trim(), sms: sms.trim(), custom: true });
  },

  async resetWording(kind) {
    await wait(350);
    ownerOnly();
    const wording = defaultWording(kind, businessName());
    return save(kind, { ...wording, custom: false });
  },

  async listSent(visitId) {
    await wait(350);
    ownerOnly();
    const booking = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === visitId);
    if (!booking) throw new AuthApiError('not-found', 'Visit not found');
    return mockSentFor(booking, MOCK_CUSTOMER_IDS[booking.customerFirstName] ?? null);
  },

  async listSentToCustomer(customerId) {
    await wait(350);
    ownerOnly();
    const visits = MOCK_CALENDAR_BOOKINGS.filter((item) => MOCK_CUSTOMER_IDS[item.customerFirstName] === customerId)
      .map((booking) => ({ booking, sent: mockSentFor(booking, customerId) }))
      .filter((item) => item.sent.length)
      .sort((a, b) => Date.parse(b.booking.startsAt) - Date.parse(a.booking.startsAt));
    const latest = visits[0];
    return latest ? { visit: { startsAt: latest.booking.startsAt, service: latest.booking.service, staffName: latest.booking.staffName }, sent: latest.sent } : null;
  },

  async getCustomerPrefs(customerId) {
    await wait(300);
    ownerOnly();
    const prefs = mockPrefsOf(customerId);
    if (!prefs) return null;
    const booking = MOCK_CALENDAR_BOOKINGS.find((item) => MOCK_CUSTOMER_IDS[item.customerFirstName] === customerId && Date.parse(item.startsAt) - 2 * DAY < Date.now());
    const last = booking ? mockSentFor(booking, customerId).at(-1) : undefined;
    return { ...prefs, last: last ? { kind: last.kind, status: last.status } : null } satisfies CustomerPrefs;
  },
};

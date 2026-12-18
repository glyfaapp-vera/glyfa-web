// the design's alerts, placed around today. read state is kept for the session

import { AuthApiError } from '../authTypes';
import type { Alert, AlertSettings, AlertsApi } from '../alertTypes';
import { mockBusinessControls } from './businessMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const READ_KEY = 'glyfa.mock.alertsRead';
const SETTINGS_KEY = 'glyfa.mock.alertSettings';

/** today at a time, or another day */
function at(days: number, hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

const add = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString();

function owners(): Alert[] {
  return [
    { id: 'a1', kind: 'cancelled', at: at(0, 7, 55), read: false, needsYou: true, customer: { name: 'Bisi Adeyemi', phone: '+2348052229090' }, service: 'Wash and set', staffName: 'Blessing', startsAt: at(2, 10), endsAt: at(2, 11), amount: 3000, depositKept: true },
    { id: 'a2', kind: 'move-request', at: at(0, 7, 30), read: false, needsYou: true, customer: { name: 'Tolu Bakare', phone: '+2349035551200' }, service: 'Cornrows', staffName: 'Chioma', startsAt: at(2, 11), endsAt: at(2, 13), wasStartsAt: at(0, 14) },
    { id: 'a3', kind: 'booked', at: at(0, 9, 12), read: false, needsYou: false, customer: { name: 'Ada Okafor', phone: '+2348031112233' }, service: 'Knotless braids', staffName: 'Chioma', startsAt: at(0, 14), endsAt: at(0, 18), amount: 5000 },
    { id: 'a4', kind: 'paid', at: at(0, 8, 40), read: true, needsYou: false, customer: { name: 'Kemi Adebayo', phone: '+2348091122334' }, service: 'Frontal install', staffName: 'Joy', startsAt: at(3, 12), endsAt: at(3, 14), amount: 5000 },
    { id: 'a5', kind: 'moved', at: at(-1, 16, 5), read: true, needsYou: false, customer: { name: 'Funke Ade', phone: '+2348054447788' }, service: 'Cornrows', staffName: 'Joy', startsAt: at(2, 11), endsAt: at(2, 13), wasStartsAt: at(0, 12), movedBy: 'Tolu' },
  ];
}

function staffs(): Alert[] {
  return [
    { id: 's1', kind: 'booked', at: at(0, 9, 12), read: false, needsYou: false, customer: { name: 'Ada Okafor', phone: null }, service: 'Knotless braids', staffName: 'Chioma', startsAt: at(0, 14), endsAt: at(0, 18) },
    { id: 's2', kind: 'moved', at: at(0, 8, 2), read: false, needsYou: false, customer: { name: 'Funke Ade', phone: null }, service: 'Cornrows', staffName: 'Chioma', startsAt: at(0, 16), endsAt: add(at(0, 16), 120), wasStartsAt: at(0, 13), movedBy: 'Ngozi' },
    { id: 's3', kind: 'cancelled', at: at(-1, 13), read: true, needsYou: false, customer: { name: 'Ify Nwosu', phone: null }, service: 'Braids touch-up', staffName: 'Chioma', startsAt: at(1, 13), endsAt: at(1, 14) },
  ];
}

function readIds(): Record<string, boolean> {
  try {
    return JSON.parse(window.sessionStorage.getItem(READ_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

const DEFAULTS: AlertSettings = { types: { bookings: true, changes: true, money: true, summary: false }, channels: { app: true, whatsapp: true, sms: false }, quiet: { from: '21:00', to: '07:00' } };

function settings(): AlertSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? (JSON.parse(raw) as AlertSettings) : structuredClone(DEFAULTS);
  } catch {
    return structuredClone(DEFAULTS);
  }
}

const staff = () => mockBusinessControls.getRole() === 'staff';

export const mockAlertsApi: AlertsApi = {
  async list() {
    await wait(300);
    const read = readIds();
    const { types } = settings();
    const shown = (alert: Alert) => (alert.kind === 'booked' ? types.bookings : alert.kind === 'paid' ? types.money : types.changes);
    return (staff() ? staffs() : owners())
      .filter(shown)
      .map((alert) => ({ ...alert, read: read[alert.id] ?? alert.read, needsYou: alert.needsYou && !(read[alert.id] ?? false) }))
      .sort((a, b) => b.at.localeCompare(a.at));
  },

  async setRead(ids, value) {
    await wait(150);
    const read = readIds();
    for (const id of ids) read[id] = value;
    window.sessionStorage.setItem(READ_KEY, JSON.stringify(read));
  },

  async getSettings() {
    await wait(250);
    return settings();
  },

  async saveSettings(next) {
    await wait(300);
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    return structuredClone(next);
  },

  async getSlotOffer() {
    await wait(250);
    if (staff()) throw new AuthApiError('forbidden', 'Only the owner can do this');
    return { waitlist: 3, past: 12 };
  },

  async offerSlot(_alertId, audience) {
    await wait(600);
    if (staff()) throw new AuthApiError('forbidden', 'Only the owner can do this');
    return audience === 'waitlist' ? 3 : 12;
  },
};

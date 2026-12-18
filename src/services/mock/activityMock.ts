// the design's lines around now, plus what staff marked, asked for and were refused (visitStore).
// the older lines are made up

import { addDays, dateKey } from '@/lib/availability';
import { pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { ActivityApi, ActivityArea, ActivityEntry, ActivityQuery } from '../activityTypes';
import type { BusinessRole } from '../businessTypes';
import { mockBusinessControls } from './businessMock';
import { MOCK_STAFF_BOOKINGS } from './teamMock';
import { readTeamActivity } from './visitStore';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const hoursAgo = (hours: number) => minutesAgo(hours * 60);
const PHONES: Record<string, string> = { Chioma: '+2348031112233', Blessing: '+2348054447788', Joy: '+2348091122334' };
const naira = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;

/** a day of the visit a few days ahead: "Tue 22 Dec" */
const ahead = (days: number) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(Date.now() + days * 86_400_000)).replace(',', '');

const LINES: [summary: string, actorName: string, actorRole: BusinessRole, hoursAgo: number, area: ActivityArea, label?: string][] = [
  ['added a booking for Funke, Wig install', 'Ngozi', 'owner', 26, 'bookings'],
  ['moved Tolu’s booking to Friday', 'Blessing', 'staff', 28, 'bookings'],
  ['changed the price of Braids', 'Ngozi', 'owner', 30, 'settings', 'Services'],
  ['cancelled Kemi’s booking', 'Ngozi', 'owner', 33, 'bookings'],
  ['signed in on a new phone', 'Chioma', 'staff', 36, 'team'],
  ['changed the opening hours', 'Ngozi', 'owner', 44, 'settings', 'Hours'],
  ['marked Ifeoma done', 'Blessing', 'staff', 50, 'bookings'],
  ['turned on phone numbers for Chioma', 'Ngozi', 'owner', 70, 'team'],
  ['added a service: Relaxer and trim', 'Ngozi', 'owner', 75, 'settings', 'Services'],
  ['added a booking for Zainab, Braids', 'Chioma', 'staff', 90, 'bookings'],
  ['added a day off: Sunday', 'Ngozi', 'owner', 100, 'settings', 'Hours'],
  ['marked Yetunde done', 'Chioma', 'staff', 120, 'bookings'],
  ['added the payout account', 'Ngozi', 'owner', 140, 'money'],
  ['joined the team', 'Blessing', 'staff', 170, 'team'],
  ['added Blessing as staff', 'Ngozi', 'owner', 172, 'team'],
  ['changed the logo', 'Ngozi', 'owner', 200, 'settings', 'Profile'],
  ['moved Amaka’s booking to Monday', 'Ngozi', 'owner', 230, 'bookings'],
  ['added a service: Wig install', 'Ngozi', 'owner', 260, 'settings', 'Services'],
  ['joined the team', 'Chioma', 'staff', 290, 'team'],
  ['added Chioma as staff', 'Ngozi', 'owner', 292, 'team'],
  ['added a service: Braids', 'Ngozi', 'owner', 320, 'settings', 'Services'],
  ['created the business profile', 'Ngozi', 'owner', 400, 'settings', 'Profile'],
];

const funke = MOCK_STAFF_BOOKINGS.m2?.find((booking) => booking.id === 'b3');

function samples(): ActivityEntry[] {
  return [
    { id: 'd1', kind: 'change', summary: 'marked Funke paid ₦8,000', actorName: 'Chioma', actorRole: 'staff', at: minutesAgo(12), area: 'money', label: 'Transfer', amount: 8000 },
    { id: 'd2', kind: 'change', summary: 'moved Tolu to Mon 11:00am', actorName: 'Chioma', actorRole: 'staff', at: minutesAgo(40), area: 'bookings' },
    {
      id: 'd3',
      kind: 'refused',
      summary: 'tried to give Kemi 50% off',
      actorName: 'Blessing',
      actorRole: 'staff',
      at: minutesAgo(75),
      area: 'money',
      reason: 'staff can’t give discounts',
      reasonLong: 'glyfa stopped it. Staff can’t give discounts in your business.',
      facts: [
        { label: 'Booking', value: `Frontal install, ${ahead(3)}` },
        { label: 'Price', value: naira(15000) },
        { label: 'Tried', value: naira(7500) },
      ],
      outcome: 'Kemi still pays ₦15,000. Nothing changed.',
      fix: { label: 'Let staff give discounts', to: '/app/team' },
    },
    {
      id: 'd4',
      kind: 'change',
      summary: 'changed Knotless braids price',
      actorName: 'Ngozi',
      actorRole: 'owner',
      at: minutesAgo(110),
      area: 'settings',
      label: 'Services',
      headline: 'Price changed',
      subject: 'Knotless braids',
      before: naira(22000),
      after: naira(25000),
      device: 'Ngozi’s iPhone',
      outcome: '3 bookings made before the change still pay ₦22,000.',
    },
    { id: 'd5', kind: 'change', summary: 'marked Ada paid ₦25,000', actorName: 'Joy', actorRole: 'staff', at: minutesAgo(150), area: 'money', amount: 25000 },
    { id: 'd6', kind: 'change', summary: 'took ₦5,000 deposit from Ify', actorName: 'Chioma', actorRole: 'staff', at: minutesAgo(170), area: 'money', label: 'Card', amount: 5000 },
    { id: 'd7', kind: 'change', summary: 'added a note to Ada', actorName: 'Chioma', actorRole: 'staff', at: hoursAgo(20), area: 'bookings', label: 'Customers' },
    { id: 'd8', kind: 'change', summary: 'refunded Bisi ₦3,000', actorName: 'Chioma', actorRole: 'staff', at: hoursAgo(64), area: 'money', label: 'Transfer' },
    ...(funke
      ? [{ id: 's3', kind: 'request' as const, summary: 'asked to move Funke’s 11am', actorName: 'Chioma', actorRole: 'staff' as const, at: hoursAgo(24.2), booking: { service: funke.service, startsAt: funke.startsAt, staffId: 'm2' }, note: 'Funke asked if she can come at 3pm' }]
      : []),
    { id: 's2', kind: 'refused', summary: 'tried to mark Funke no-show', actorName: 'Blessing', actorRole: 'staff', at: hoursAgo(24.9) },
    { id: 's1', kind: 'refused', summary: 'tried to open Ada’s booking', actorName: 'Blessing', actorRole: 'staff', at: hoursAgo(25) },
    ...LINES.map(([summary, actorName, actorRole, hours, area, label], index): ActivityEntry => ({ id: `a${LINES.length - index}`, kind: 'change', summary, actorName, actorRole, at: hoursAgo(hours), area, label })),
  ];
}

const staff = () => mockBusinessControls.getRole() === 'staff';

/** everything the viewer may see, newest first */
function all(): ActivityEntry[] {
  const entries = [...readTeamActivity(), ...samples()]
    .map((entry) => ({ ...entry, ...(entry.actorRole === 'staff' && PHONES[entry.actorName] && { actorPhone: PHONES[entry.actorName] }) }))
    .sort((a, b) => b.at.localeCompare(a.at));
  return staff() ? entries.filter((entry) => entry.actorName === 'Chioma') : entries;
}

function inPeriod(entry: ActivityEntry, query: ActivityQuery): boolean {
  const day = dateKey(new Date(entry.at));
  const today = dateKey(new Date());
  switch (query.period) {
    case null:
      return true;
    case 'today':
      return day === today;
    case 'week':
      return day > addDays(today, -7);
    case 'month':
      return day > addDays(today, -30);
    case 'dates':
      return (!query.from || day >= query.from) && (!query.to || day <= query.to);
  }
}

export const matchesQuery = (entry: ActivityEntry, query: ActivityQuery) =>
  (!query.area || (entry.area ?? 'bookings') === query.area) && (!query.who || entry.actorName === query.who) && (!query.refusedOnly || entry.kind === 'refused') && inPeriod(entry, query);

function ownerOnly() {
  if (staff()) throw new AuthApiError('forbidden', 'Only the owner can do this');
}

/** Monday of this week */
function monday(): string {
  const today = new Date();
  return dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7)));
}

export const mockActivityApi: ActivityApi = {
  async listActivity({ page, query }) {
    await wait(350);
    const found = all().filter((entry) => matchesQuery(entry, query));
    return { ...structuredClone(pageOf(found, page)), amount: found.reduce((sum, entry) => sum + (entry.amount ?? 0), 0) };
  },

  async getEntry(id) {
    await wait(250);
    const entry = all().find((item) => item.id === id);
    if (!entry) throw new AuthApiError('not-found', 'That activity is not there anymore');
    return structuredClone(entry);
  },

  async getWeek() {
    await wait(250);
    ownerOnly();
    const start = monday();
    const week = all().filter((entry) => dateKey(new Date(entry.at)) >= start);
    const days = Array.from({ length: 7 }, (_, index) => week.filter((entry) => dateKey(new Date(entry.at)) === addDays(start, index)).length);
    return { days, refused: week.filter((entry) => entry.kind === 'refused').length, active: new Set(week.map((entry) => entry.actorName)).size };
  },

  async listPeople() {
    await wait(200);
    ownerOnly();
    return [...new Set(all().map((entry) => entry.actorName))].sort((a, b) => (a === 'Ngozi' ? -1 : b === 'Ngozi' ? 1 : 0));
  },
};

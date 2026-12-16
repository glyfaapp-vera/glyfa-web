// what staff marked, asked for and were refused comes from visitStore. the older lines are made up

import { pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { ActivityApi, ActivityEntry, ActivityFilter } from '../activityTypes';
import type { BusinessRole } from '../businessTypes';
import { mockBusinessControls } from './businessMock';
import { MOCK_STAFF_BOOKINGS } from './teamMock';
import { readTeamActivity } from './visitStore';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const LINES: [summary: string, actorName: string, actorRole: BusinessRole, hoursAgo: number][] = [
  ['added a booking for Funke, Wig install', 'Ngozi', 'owner', 26],
  ['moved Tolu’s booking to Friday', 'Blessing', 'staff', 28],
  ['changed the price of Braids', 'Ngozi', 'owner', 30],
  ['cancelled Kemi’s booking', 'Ngozi', 'owner', 33],
  ['signed in on a new phone', 'Chioma', 'staff', 36],
  ['changed the opening hours', 'Ngozi', 'owner', 44],
  ['marked Ifeoma done', 'Blessing', 'staff', 50],
  ['turned on phone numbers for Chioma', 'Ngozi', 'owner', 70],
  ['added a service: Relaxer and trim', 'Ngozi', 'owner', 75],
  ['added a booking for Zainab, Braids', 'Chioma', 'staff', 90],
  ['added a day off: Sunday', 'Ngozi', 'owner', 100],
  ['marked Yetunde done', 'Chioma', 'staff', 120],
  ['added the payout account', 'Ngozi', 'owner', 140],
  ['joined the team', 'Blessing', 'staff', 170],
  ['added Blessing as staff', 'Ngozi', 'owner', 172],
  ['changed the logo', 'Ngozi', 'owner', 200],
  ['moved Amaka’s booking to Monday', 'Ngozi', 'owner', 230],
  ['added a service: Wig install', 'Ngozi', 'owner', 260],
  ['joined the team', 'Chioma', 'staff', 290],
  ['added Chioma as staff', 'Ngozi', 'owner', 292],
  ['added a service: Braids', 'Ngozi', 'owner', 320],
  ['created the business profile', 'Ngozi', 'owner', 400],
];

const funke = MOCK_STAFF_BOOKINGS.m2?.find((booking) => booking.id === 'b3');

const SAMPLES: ActivityEntry[] = [
  ...(funke
    ? [{ id: 's3', kind: 'request' as const, summary: 'asked to move Funke’s 11am', actorName: 'Chioma', actorRole: 'staff' as const, at: hoursAgo(24.2), booking: { service: funke.service, startsAt: funke.startsAt, staffId: 'm2' }, note: 'Funke asked if she can come at 3pm' }]
    : []),
  { id: 's2', kind: 'refused', summary: 'tried to mark Funke no-show', actorName: 'Blessing', actorRole: 'staff', at: hoursAgo(24.9) },
  { id: 's1', kind: 'refused', summary: 'tried to open Ada’s booking', actorName: 'Blessing', actorRole: 'staff', at: hoursAgo(25) },
  ...LINES.map(([summary, actorName, actorRole, hours], index): ActivityEntry => ({ id: `a${LINES.length - index}`, kind: 'change', summary, actorName, actorRole, at: hoursAgo(hours) })),
];

const matching = (filter: ActivityFilter) => [...readTeamActivity(), ...SAMPLES].filter((entry) => filter === 'all' || entry.kind === filter);

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

export const mockActivityApi: ActivityApi = {
  async listActivity({ page, filter }) {
    await wait(350);
    ownerOnly();
    return structuredClone(pageOf(matching(filter), page));
  },

  async getCounts() {
    await wait(200);
    ownerOnly();
    return { refused: matching('refused').length, requests: matching('request').length };
  },
};

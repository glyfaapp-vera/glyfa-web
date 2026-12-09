// three pages of what happened in the business. searches the change and the person

import { matchesSearch, pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { ActivityApi, ActivityEntry } from '../activityTypes';
import type { BusinessRole } from '../businessTypes';
import { mockBusinessControls } from './businessMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const LINES: [summary: string, actorName: string, actorRole: BusinessRole, hoursAgo: number][] = [
  ['Booking for Ada marked done', 'Chioma', 'staff', 1],
  ['Booking added for Funke, Wig install', 'Ngozi', 'owner', 3],
  ['Deposit of ₦5,000 received from Halima', 'Ngozi', 'owner', 5],
  ['Booking for Tolu moved to Friday', 'Blessing', 'staff', 9],
  ['Service price changed: Braids', 'Ngozi', 'owner', 20],
  ['Booking for Kemi cancelled', 'Ngozi', 'owner', 26],
  ['Signed in on a new phone', 'Chioma', 'staff', 30],
  ['Opening hours changed', 'Ngozi', 'owner', 44],
  ['Booking for Ifeoma marked done', 'Blessing', 'staff', 50],
  ['Phone numbers turned on for Chioma', 'Ngozi', 'owner', 70],
  ['Service added: Relaxer and trim', 'Ngozi', 'owner', 75],
  ['Booking added for Zainab, Braids', 'Chioma', 'staff', 90],
  ['Day off added: Sunday', 'Ngozi', 'owner', 100],
  ['Booking for Yetunde marked done', 'Chioma', 'staff', 120],
  ['Payout account added', 'Ngozi', 'owner', 140],
  ['Blessing joined the team', 'Blessing', 'staff', 170],
  ['Blessing added as staff', 'Ngozi', 'owner', 172],
  ['Logo changed', 'Ngozi', 'owner', 200],
  ['Booking for Amaka moved to Monday', 'Ngozi', 'owner', 230],
  ['Service added: Wig install', 'Ngozi', 'owner', 260],
  ['Chioma joined the team', 'Chioma', 'staff', 290],
  ['Chioma added as staff', 'Ngozi', 'owner', 292],
  ['Service added: Braids', 'Ngozi', 'owner', 320],
  ['Business profile created', 'Ngozi', 'owner', 400],
];

const entries: ActivityEntry[] = LINES.map(([summary, actorName, actorRole, hours], index) => ({
  id: `a${LINES.length - index}`,
  summary,
  actorName,
  actorRole,
  at: hoursAgo(hours),
}));

export const mockActivityApi: ActivityApi = {
  async listActivity({ page, search }) {
    await wait(350);
    if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
    const matching = entries.filter((entry) => matchesSearch(search, [entry.summary, entry.actorName]));
    return structuredClone(pageOf(matching, page));
  },
};

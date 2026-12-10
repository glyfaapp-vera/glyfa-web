// inviting a number ending 0000 fails. staff get forbidden on owner-only calls

import { pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { HomeBooking } from '../homeTypes';
import type { PermissionChange, Team, TeamApi } from '../teamTypes';
import { mockBusinessApi, mockBusinessControls } from './businessMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PHONES_KEY = 'glyfa.mock.showPhonesToStaff';

const daysAgo = (days: number, hour = 9, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const at = (daysFromToday: number, hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

let team: Team = {
  members: [
    { id: 'm1', name: 'Ngozi', phone: '+2348030000101', role: 'owner', joinedAt: daysAgo(40) },
    { id: 'm2', name: 'Chioma', phone: '+2348031112233', role: 'staff', title: 'Stylist', joinedAt: daysAgo(12) },
    { id: 'm3', name: 'Blessing', phone: '+2348054447788', role: 'staff', title: 'Stylist', joinedAt: daysAgo(12) },
  ],
  invites: [],
  plan: { name: 'Team', staffLimit: 5 },
};

// enough older changes to fill two pages
let changes: PermissionChange[] = [
  { id: 'p14', summary: 'Phone numbers turned off for Blessing', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(1, 17, 5) },
  { id: 'p13', summary: 'Phone numbers turned on for Blessing', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(2, 9, 12) },
  { id: 'p12', summary: 'Phone numbers turned off for Chioma', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(3, 14, 30) },
  { id: 'p11', summary: 'Phone numbers turned on for Chioma', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(4, 10, 2) },
  { id: 'p10', summary: 'Phone numbers turned off', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(5, 18, 44) },
  { id: 'p9', summary: 'Phone numbers turned on', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(6, 8, 21) },
  { id: 'p8', summary: 'Kemi removed from the team', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(7, 12, 0) },
  { id: 'p7', summary: 'Kemi joined the team', actorName: 'Kemi', actorRole: 'staff', at: daysAgo(8, 15, 37) },
  { id: 'p6', summary: 'Kemi added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(8, 15, 10) },
  { id: 'p5', summary: 'Blessing joined the team', actorName: 'Blessing', actorRole: 'staff', at: daysAgo(11, 19, 3) },
  { id: 'p4', summary: 'Chioma joined the team', actorName: 'Chioma', actorRole: 'staff', at: daysAgo(11, 16, 48) },
  { id: 'p3', summary: 'Phone numbers turned off', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(11, 9, 40) },
  { id: 'p2', summary: 'Blessing added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(12, 9, 14) },
  { id: 'p1', summary: 'Chioma added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(12, 9, 10) },
];

/** staff bookings, shared with the bookings mock */
export const MOCK_STAFF_BOOKINGS: Record<string, HomeBooking[]> = {
  // enough for two pages on staff Home
  m2: [
    { id: 'b1', startsAt: at(0, 10), service: 'Braids', customerFirstName: 'Ada', status: 'confirmed' },
    { id: 'b3', startsAt: at(1, 11), service: 'Relaxer and trim', customerFirstName: 'Funke', status: 'confirmed' },
    { id: 'b5', startsAt: at(3, 9), service: 'Wash and style', customerFirstName: 'Halima', status: 'confirmed' },
    { id: 'b6', startsAt: at(4, 12), service: 'Braids', customerFirstName: 'Tolu', status: 'pending' },
    { id: 'b7', startsAt: at(5, 10), service: 'Wig install', customerFirstName: 'Ngozi', status: 'confirmed' },
    { id: 'b8', startsAt: at(6, 15), service: 'Relaxer and trim', customerFirstName: 'Aisha', status: 'confirmed' },
    { id: 'b9', startsAt: at(8, 11), service: 'Braids', customerFirstName: 'Bimpe', status: 'pending' },
    { id: 'b10', startsAt: at(9, 9), service: 'Wash and style', customerFirstName: 'Kemi', status: 'confirmed' },
    { id: 'b11', startsAt: at(10, 13), service: 'Wig install', customerFirstName: 'Ifeoma', status: 'confirmed' },
    { id: 'b12', startsAt: at(11, 10), service: 'Braids', customerFirstName: 'Zainab', status: 'confirmed' },
    { id: 'b13', startsAt: at(12, 14), service: 'Relaxer and trim', customerFirstName: 'Yetunde', status: 'pending' },
    { id: 'b14', startsAt: at(13, 11), service: 'Wash and style', customerFirstName: 'Amaka', status: 'confirmed' },
  ],
  m3: [{ id: 'b2', startsAt: at(0, 13), service: 'Wig install', customerFirstName: 'Funke', status: 'confirmed' }],
};

/** staff are always signed in as Chioma */
export const MOCK_SIGNED_IN_STAFF_ID = 'm2';

export function mockShowPhonesToStaff(): boolean {
  try {
    return window.localStorage.getItem(PHONES_KEY) === 'true';
  } catch {
    return false;
  }
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

function record(summary: string): PermissionChange {
  const change = { id: `p${Date.now()}`, summary, actorName: 'Ngozi', actorRole: 'owner' as const, at: new Date().toISOString() };
  changes = [change, ...changes];
  return change;
}

export const mockTeamApi: TeamApi = {
  async getTeam() {
    await wait(450);
    ownerOnly();
    return structuredClone(team);
  },

  async inviteStaff({ name, phone }) {
    await wait(700);
    ownerOnly();
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not send the invite');
    const invite = { id: `i${Date.now()}`, name, phone, sentAt: new Date().toISOString() };
    team = { ...team, invites: [...team.invites, invite] };
    record(`${name} invited as staff`);
    return structuredClone(invite);
  },

  async resendInvite(inviteId) {
    await wait(500);
    ownerOnly();
    const sentAt = new Date().toISOString();
    team = { ...team, invites: team.invites.map((invite) => (invite.id === inviteId ? { ...invite, sentAt } : invite)) };
    const invite = team.invites.find((item) => item.id === inviteId);
    if (!invite) throw new AuthApiError('server', 'Invite not found');
    return structuredClone(invite);
  },

  async cancelInvite(inviteId) {
    await wait(450);
    ownerOnly();
    team = { ...team, invites: team.invites.filter((invite) => invite.id !== inviteId) };
  },

  async removeMember(memberId) {
    await wait(600);
    ownerOnly();
    team = { ...team, members: team.members.filter((member) => member.id !== memberId || member.role === 'owner') };
    return { removedAt: new Date().toISOString() };
  },

  async getPermissions() {
    await wait(350);
    ownerOnly();
    return { showPhonesToStaff: mockShowPhonesToStaff() };
  },

  async setShowPhonesToStaff(on) {
    await wait(500);
    ownerOnly();
    try {
      window.localStorage.setItem(PHONES_KEY, String(on));
    } catch {
      // ignore
    }
    return record(on ? 'Phone numbers turned on' : 'Phone numbers turned off');
  },

  async getPermissionChanges({ page }) {
    await wait(400);
    ownerOnly();
    return structuredClone(pageOf(changes, page));
  },

  async getStaffPreview(memberId) {
    await wait(400);
    ownerOnly();
    const member = team.members.find((item) => item.id === memberId);
    if (!member) throw new AuthApiError('server', 'Staff member not found');
    return { name: member.name, bookings: structuredClone(MOCK_STAFF_BOOKINGS[memberId] ?? []) };
  },

  async getMyProfile() {
    await wait(300);
    const { profile } = await mockBusinessApi.getProfile();
    const staff = mockBusinessControls.getRole() === 'staff';
    const me = team.members.find((member) => member.id === (staff ? MOCK_SIGNED_IN_STAFF_ID : 'm1'))!;
    return { name: me.name, role: me.role, phone: me.phone, businessName: profile.name ?? '' };
  },

  // code 1234 accepts, like the other mock codes
  async acceptInvite({ code }) {
    await wait(500);
    return code === '1234' ? { status: 'verified', value: undefined } : { status: 'wrong', attemptsRemaining: 4 };
  },
};

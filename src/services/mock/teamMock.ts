// fake team backend with delays. off with VITE_USE_MOCK_API=false
//
// starts with the owner and two staff (2 of 5 on the Team plan), like the M-45 design.
// inviting a number ending in 0000 fails, to see the error state.
// staff ("Dev only" switch on More) get a forbidden error on everything owner only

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

let changes: PermissionChange[] = [
  { id: 'p3', summary: 'Phone numbers turned off', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(11, 9, 40) },
  { id: 'p2', summary: 'Blessing added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(12, 9, 14) },
  { id: 'p1', summary: 'Chioma added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(12, 9, 10) },
];

/** staff bookings, shared with the bookings mock */
export const MOCK_STAFF_BOOKINGS: Record<string, HomeBooking[]> = {
  m2: [
    { id: 'b1', startsAt: at(0, 10), service: 'Braids', customerFirstName: 'Ada', status: 'confirmed' },
    { id: 'b3', startsAt: at(1, 11), service: 'Relaxer and trim', customerFirstName: 'Funke', status: 'confirmed' },
  ],
  m3: [{ id: 'b2', startsAt: at(0, 13), service: 'Wig install', customerFirstName: 'Funke', status: 'confirmed' }],
};

/** in the mock, staff are always signed in as Chioma */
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

  async getPermissionChanges() {
    await wait(400);
    ownerOnly();
    return structuredClone(changes);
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
};

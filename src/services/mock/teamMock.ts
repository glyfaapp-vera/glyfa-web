// fake team backend with delays. off with VITE_USE_MOCK_API=false
//
// starts with the owner, two staff and one pending invite (3 of 5 seats used)
// inviting a number ending in 0000 fails, to see the error state
// staff ("Dev only" buttons on /app) get a forbidden error

import { AuthApiError } from '../authTypes';
import { mockBusinessControls } from './businessMock';
import type { Team, TeamApi } from '../teamTypes';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

let team: Team = {
  members: [
    { id: 'm1', name: 'Ngozi', phone: '+2348031112233', role: 'owner', joinedAt: daysAgo(40) },
    { id: 'm2', name: 'Chioma', phone: '+2348034445566', role: 'staff', joinedAt: daysAgo(20) },
    { id: 'm3', name: 'Emeka', phone: '+2349057778899', role: 'staff', joinedAt: daysAgo(6) },
  ],
  invites: [{ id: 'i1', name: 'Tunde', phone: '+2348129990011', sentAt: daysAgo(2) }],
  plan: { name: 'Team', staffLimit: 5 },
};

export const mockTeamApi: TeamApi = {
  async getTeam() {
    await wait(450);
    // same "Dev only" role switch as the business profile
    if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can manage the team');
    return structuredClone(team);
  },

  async inviteStaff({ name, phone }) {
    await wait(600);
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not send the invite');
    const invite = { id: `i${Date.now()}`, name, phone, sentAt: new Date().toISOString() };
    team = { ...team, invites: [...team.invites, invite] };
    return structuredClone(invite);
  },

  async resendInvite(inviteId) {
    await wait(500);
    const sentAt = new Date().toISOString();
    team = { ...team, invites: team.invites.map((invite) => (invite.id === inviteId ? { ...invite, sentAt } : invite)) };
    const invite = team.invites.find((item) => item.id === inviteId);
    if (!invite) throw new AuthApiError('server', 'Invite not found');
    return structuredClone(invite);
  },

  async cancelInvite(inviteId) {
    await wait(450);
    team = { ...team, invites: team.invites.filter((invite) => invite.id !== inviteId) };
  },

  async removeMember(memberId) {
    await wait(600);
    team = { ...team, members: team.members.filter((member) => member.id !== memberId || member.role === 'owner') };
    return { removedAt: new Date().toISOString() };
  },
};

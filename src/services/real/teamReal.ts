// TODO(backend): paths and shapes are a proposal (see README, "Team").
// only this file needs updating, screens only see TeamApi

import { apiRequest } from '../http';
import type { Team, TeamApi, TeamInvite } from '../teamTypes';
import { call } from './authReal';

export const realTeamApi: TeamApi = {
  getTeam: () => call(() => apiRequest<Team>('/team')),

  inviteStaff: (input) => call(() => apiRequest<TeamInvite>('/team/invites', { method: 'POST', body: input })),

  resendInvite: (inviteId) =>
    call(() => apiRequest<TeamInvite>(`/team/invites/${encodeURIComponent(inviteId)}/resend`, { method: 'POST' })),

  cancelInvite: (inviteId) =>
    call(() => apiRequest<void>(`/team/invites/${encodeURIComponent(inviteId)}`, { method: 'DELETE' })),

  removeMember: (memberId) =>
    call(() => apiRequest<{ removedAt: string }>(`/team/members/${encodeURIComponent(memberId)}`, { method: 'DELETE' })),
};

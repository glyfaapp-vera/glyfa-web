// pure rules for the team screens, kept out of components so they're testable

import type { Team } from '@/services/teamTypes';

/** staff members plus pending invites, since an invite holds a seat */
export function seatsUsed(team: Team): number {
  return team.members.filter((member) => member.role === 'staff').length + team.invites.length;
}

export function atStaffLimit(team: Team): boolean {
  return seatsUsed(team) >= team.plan.staffLimit;
}

export type InviteProblem = 'name-empty' | 'phone-taken' | null;

/** phone is E.164. a number already on the team or already invited can't be invited again */
export function inviteProblem(team: Team, name: string, phone: string): InviteProblem {
  if (!name.trim()) return 'name-empty';
  const taken = team.members.some((member) => member.phone === phone) || team.invites.some((invite) => invite.phone === phone);
  return taken ? 'phone-taken' : null;
}

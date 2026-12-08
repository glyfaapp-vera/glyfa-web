
import type { Team } from '@/services/teamTypes';

/** an invite holds a seat too */
export function seatsUsed(team: Team): number {
  return team.members.filter((member) => member.role === 'staff').length + team.invites.length;
}

/** no limit to apply until the backend sends the plan */
export function atStaffLimit(team: Team): boolean {
  return team.plan !== null && seatsUsed(team) >= team.plan.staffLimit;
}

export type InviteProblem = 'name-empty' | 'phone-taken' | null;

/** phone is E.164. existing members and invites can't be invited again */
export function inviteProblem(team: Team, name: string, phone: string): InviteProblem {
  if (!name.trim()) return 'name-empty';
  const taken = team.members.some((member) => member.phone === phone) || team.invites.some((invite) => invite.phone === phone);
  return taken ? 'phone-taken' : null;
}

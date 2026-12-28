import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import type { Team, TeamInvite } from '@/services/teamTypes';
import { WEEKDAY_SHORT } from '../profile/profileRules';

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

/** invites last 7 days */
export const INVITE_DAYS = 7;

export function inviteExpired(invite: Pick<TeamInvite, 'expiresAt'>, now: Date = new Date()): boolean {
  return invite.expiresAt !== null && Date.parse(invite.expiresAt) <= now.getTime();
}

/** whole days between two moments, by calendar day */
function dayGap(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

/** "today", "yesterday", "2 days ago" */
export function daysAgo(iso: string, now: Date = new Date()): string {
  const days = dayGap(new Date(iso), now);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** days the link still works, at least 0 */
export function daysLeft(expiresAt: string | null, now: Date = new Date()): number | null {
  if (!expiresAt) return null;
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - now.getTime()) / 86_400_000));
}

/** "Tue to Sat", "Mon, Wed", "Mon to Fri, Sun" */
export function daysLine(days: readonly Weekday[]): string {
  const picked = WEEKDAYS.filter((day) => days.includes(day));
  const runs: Weekday[][] = [];
  for (const day of picked) {
    const last = runs[runs.length - 1];
    const previous = last?.[last.length - 1];
    if (last && previous && WEEKDAYS.indexOf(day) === WEEKDAYS.indexOf(previous) + 1) last.push(day);
    else runs.push([day]);
  }
  return runs
    .map((run) => {
      const first = WEEKDAY_SHORT[run[0]!];
      if (run.length === 1) return first;
      if (run.length === 2) return `${first}, ${WEEKDAY_SHORT[run[1]!]}`;
      return `${first} to ${WEEKDAY_SHORT[run[run.length - 1]!]}`;
    })
    .join(', ');
}

/** the link without https://, the way the design shows it */
export const shortLink = (link: string) => link.replace(/^https?:\/\//, '');

/** "Tunde Bello" -> "Tunde" */
export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;

// shared by mock and real, both implement TeamApi so tsc catches drift
//
// M-45 team management. Failures are thrown as AuthApiError so screens can reuse
// requestErrorMessage.

export interface TeamMember {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  role: 'owner' | 'staff';
  /** ISO 8601 */
  joinedAt: string;
}

export interface TeamInvite {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  /** ISO 8601, last time the invite went out */
  sentAt: string;
}

export interface Team {
  members: TeamMember[];
  /** sent but not accepted yet */
  invites: TeamInvite[];
  plan: {
    name: string;
    /** staff seats, pending invites count against it */
    staffLimit: number;
  };
}

export interface TeamApi {
  getTeam(): Promise<Team>;
  inviteStaff(input: { name: string; phone: string }): Promise<TeamInvite>;
  resendInvite(inviteId: string): Promise<TeamInvite>;
  cancelInvite(inviteId: string): Promise<void>;
  /** ends their access at once; their past bookings stay with the business */
  removeMember(memberId: string): Promise<{ removedAt: string }>;
}

// shared by mock and real, both implement TeamApi so tsc catches drift
//
// M-45 team management. Failures are thrown as AuthApiError so screens can reuse
// requestErrorMessage.

import type { HomeBooking } from './homeTypes';

export interface TeamMember {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  role: 'owner' | 'staff';
  /** e.g. "Stylist". TODO(design): the add form has no field for it yet */
  title?: string;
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

/** "Who can see what": only the phone number setting can change, the rest is fixed */
export interface PermissionSettings {
  /** on: staff see the customer's number on their own bookings. off: hidden everywhere */
  showPhonesToStaff: boolean;
}

export interface PermissionChange {
  id: string;
  /** e.g. "Phone numbers turned on" */
  summary: string;
  actorName: string;
  actorRole: 'owner' | 'staff';
  /** ISO 8601 */
  at: string;
}

/** what a staff member sees on Home, for "See what Chioma sees" */
export interface StaffPreview {
  name: string;
  bookings: HomeBooking[];
}

/** the signed-in person's own profile, staff or owner */
export interface MyProfile {
  name: string;
  role: 'owner' | 'staff';
  /** E.164 */
  phone: string;
  businessName: string;
}

export interface TeamApi {
  getTeam(): Promise<Team>;
  inviteStaff(input: { name: string; phone: string }): Promise<TeamInvite>;
  resendInvite(inviteId: string): Promise<TeamInvite>;
  cancelInvite(inviteId: string): Promise<void>;
  /** ends their access at once; their past bookings stay with the business */
  removeMember(memberId: string): Promise<{ removedAt: string }>;

  // permissions, owner only (staff get 403)
  getPermissions(): Promise<PermissionSettings>;
  /** records the change with the owner's name and the time */
  setShowPhonesToStaff(on: boolean): Promise<PermissionChange>;
  /** newest first */
  getPermissionChanges(): Promise<PermissionChange[]>;
  getStaffPreview(memberId: string): Promise<StaffPreview>;

  getMyProfile(): Promise<MyProfile>;
}

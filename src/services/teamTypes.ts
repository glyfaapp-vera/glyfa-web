// errors are thrown as AuthApiError so screens can use requestErrorMessage

import type { Page } from '@/lib/paging';
import type { VerifyOtpResult } from './authTypes';
import type { HomeBooking } from './homeTypes';

export interface TeamMember {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  role: 'owner' | 'staff';
  /** TODO(design): the add form has no field for this yet */
  title?: string;
  /** ISO 8601 */
  joinedAt: string;
}

export interface TeamInvite {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  /** ISO 8601, last send */
  sentAt: string;
}

export interface Team {
  members: TeamMember[];
  invites: TeamInvite[];
  /** null until the backend sends the plan (TODO(backend): GB0-184 limits) */
  plan: {
    name: string;
    /** pending invites count against it */
    staffLimit: number;
  } | null;
}

/** only the phone setting is configurable */
export interface PermissionSettings {
  /** staff only ever see numbers on their own bookings */
  showPhonesToStaff: boolean;
}

export interface PermissionChange {
  id: string;
  summary: string;
  actorName: string;
  actorRole: 'owner' | 'staff';
  /** ISO 8601 */
  at: string;
}

/** what a staff member sees on Home */
export interface StaffPreview {
  name: string;
  bookings: HomeBooking[];
}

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
  /** past bookings stay with the business */
  removeMember(memberId: string): Promise<{ removedAt: string }>;

  // owner only, staff get 403
  getPermissions(): Promise<PermissionSettings>;
  setShowPhonesToStaff(on: boolean): Promise<PermissionChange>;
  /** newest first, one page at a time */
  getPermissionChanges(input: { page: number }): Promise<Page<PermissionChange>>;
  getStaffPreview(memberId: string): Promise<StaffPreview>;

  getMyProfile(): Promise<MyProfile>;

  /** staff accepting the invite from the SMS link; doesn't sign them in */
  acceptInvite(input: { invitationId: string; phone: string; code: string }): Promise<VerifyOtpResult<void>>;
}

// errors are thrown as AuthApiError so screens can use requestErrorMessage

import type { Page } from '@/lib/paging';
import type { SendOtpResult, SignedIn, VerifyOtpResult } from './authTypes';
import type { OtpChannel } from '@/types/auth';
import type { Weekday } from './businessTypes';
import type { HomeBooking } from './homeTypes';

export interface TeamMember {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  role: 'owner' | 'staff';
  /** what they do, e.g. "Barber" (M-31.2 "What they do") */
  title?: string;
  /** ISO 8601 */
  joinedAt: string;
}

export interface TeamInvite {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  title?: string;
  /** ISO 8601, last send */
  sentAt: string;
  /** ISO 8601, or null: links don't run out on the backend (2026-12-30), only when used or cancelled */
  expiresAt: string | null;
  /** the sign-in link, when known */
  link: string | null;
  /** what the owner picked while adding them (M-31.3), applied when they join */
  setup: StaffSetup | null;
}

/** services, days, hours and commission picked while adding someone */
export interface StaffSetup {
  serviceIds: string[];
  /** their names, for the invite row */
  serviceNames: string[];
  days: Weekday[];
  /** 24h "HH:MM" */
  start: string;
  end: string;
  /** percent. null = the business default */
  commission: number | null;
}

export interface InviteInput {
  name: string;
  /** E.164 */
  phone: string;
  title?: string;
  setup?: StaffSetup;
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
  title?: string;
  businessName: string;
  /** names only: staff never get prices, rates or margins here */
  services: string[];
  bookingsToday: number;
}

/** what the invite link opens with, before the person proves the number */
export interface StaffInvite {
  invitationId: string;
  businessName: string;
  /** the owner who sent it */
  ownerName: string;
  staffName: string;
  title?: string;
}

/** a phone a staff member signed in on, for the owner's view of their sign-in */
export interface StaffDevice {
  id: string;
  deviceName: string;
  status: 'active' | 'signed-out';
  /** signed in at for active phones, signed out at otherwise. ISO 8601 */
  at: string;
  faceIdOn: boolean;
  /** set when it was signed out because they signed in on another phone */
  movedTo?: string;
}

export interface StaffSignIn {
  member: TeamMember;
  /** newest first */
  devices: StaffDevice[];
}

export interface TeamApi {
  getTeam(): Promise<Team>;
  /** 'already-registered' when the number is already in the team */
  inviteStaff(input: InviteInput): Promise<TeamInvite>;
  resendInvite(inviteId: string): Promise<TeamInvite>;
  cancelInvite(inviteId: string): Promise<void>;

  // owner only, staff get 403
  getPermissions(): Promise<PermissionSettings>;
  setShowPhonesToStaff(on: boolean): Promise<PermissionChange>;
  /** newest first, one page at a time */
  getPermissionChanges(input: { page: number }): Promise<Page<PermissionChange>>;
  getStaffPreview(memberId: string): Promise<StaffPreview>;

  getMyProfile(): Promise<MyProfile>;

  /** staff accepting the invite after signing in with the invited number, with the token from its link. 'conflict' when the number doesn't match or the invite was cancelled */
  acceptInvite(token: string): Promise<void>;

  // M-32 staff sign-in from the invite link. TODO(backend): none of these are in Swagger yet
  /** throws not-found when the link is wrong or the invite was cancelled */
  getInvite(invitationId: string): Promise<StaffInvite>;
  /** throws not-found when the number isn't the one the owner added */
  sendJoinCode(input: { invitationId: string; phone: string; channel?: OtpChannel }): Promise<SendOtpResult>;
  /** accepts the invite and signs them in on this phone */
  joinWithCode(input: { invitationId: string; phone: string; code: string }): Promise<VerifyOtpResult<SignedIn>>;

  /** owner only */
  getStaffSignIn(memberId: string): Promise<StaffSignIn>;
  /** owner only: ends every session that staff member has */
  signStaffOut(memberId: string): Promise<StaffSignIn>;
}

// shapes from staging Swagger at /api/v1/docs (business staff and permission history)
//
// TODO(backend): not in the API yet, so these fail with 'server' until they are:
//   cancelInvite, getStaffPreview, getMyProfile, and the plan with its
//   staff limit (GB0-184: 5 on Team, 20 on Studio). getTeam returns plan: null meanwhile

import { PAGE_SIZE } from '@/lib/paging';
import { businessApi } from '../businessApi';
import { HttpError, apiRequest } from '../http';
import { AuthApiError } from '../authTypes';
import type { PermissionChange, Team, TeamApi, TeamInvite, TeamMember } from '../teamTypes';
import { call, checkCode } from './authReal';
import { readOwner } from './availabilityReal';

interface ApiStaffMember {
  id: string;
  name: string;
  phoneNumber: string;
  role: 'OWNER' | 'STAFF';
  roleInBusiness?: string | null;
  canViewCustomerPhoneNumbers?: boolean;
  status: 'PENDING' | 'EXPIRED' | 'ACTIVE' | string;
  invitedAt: string | null;
  inviteExpiresAt: string | null;
  joinedAt: string | null;
  createdAt: string;
}

interface ApiInviteResult {
  staffMember: ApiStaffMember;
  invitationId: string;
  resendAvailableAt?: string;
}

interface ApiPermissionChange {
  id: string;
  actorName?: string | null;
  targetName?: string | null;
  field?: string | null;
  action: string;
  beforeValue?: unknown;
  afterValue?: unknown;
  createdAt: string;
}

// the page block every paged list sends back
interface ApiPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

const listStaff = async () => (await apiRequest<{ staffMembers: ApiStaffMember[] }>('/business/staff')).staffMembers;

const toMember = (member: ApiStaffMember): TeamMember => ({
  id: member.id,
  name: member.name,
  phone: member.phoneNumber,
  role: member.role === 'OWNER' ? 'owner' : 'staff',
  title: member.roleInBusiness ?? undefined,
  joinedAt: member.joinedAt ?? member.createdAt,
});

/** the app's join page for an invitation, the link the backend's SMS points at */
const joinLink = (invitationId: string) => `${globalThis.location?.origin ?? ''}${import.meta.env.BASE_URL.replace(/\/$/, '')}/join/${encodeURIComponent(invitationId)}`;

// TODO(backend): the staff list has no invitationId, so the link is only known right after
// sending; services, days and commission can't be set before someone joins (see M-31 notes)
const toInvite = (member: ApiStaffMember, invitationId?: string): TeamInvite => ({
  id: member.id,
  name: member.name,
  phone: member.phoneNumber,
  title: member.roleInBusiness ?? undefined,
  sentAt: member.invitedAt ?? member.createdAt,
  expiresAt: member.inviteExpiresAt,
  link: invitationId ? joinLink(invitationId) : null,
  setup: null,
});

const staffOnly = (members: ApiStaffMember[]) => members.filter((member) => member.role !== 'OWNER');

// the history has action codes; the screen shows one line per change
function summarise(change: ApiPermissionChange): { summary: string; byStaff: boolean } {
  const who = change.targetName ?? 'A staff member';
  if (change.field === 'canViewCustomerPhoneNumbers') {
    return { summary: `Phone numbers turned ${change.afterValue ? 'on' : 'off'} for ${who}`, byStaff: false };
  }
  if (change.field === 'canSetDaysOff') return { summary: `${who} ${change.afterValue ? 'can now' : 'can no longer'} set their own days off`, byStaff: false };
  if (change.field === 'canSetHours') return { summary: `${who} ${change.afterValue ? 'can now' : 'can no longer'} change their own hours`, byStaff: false };
  if (/accept|activ|join/i.test(change.action)) return { summary: `${who} joined the team`, byStaff: true };
  if (/invit/i.test(change.action)) return { summary: `${who} added as staff`, byStaff: false };
  const words = change.action.replace(/_/g, ' ');
  return { summary: words.charAt(0).toUpperCase() + words.slice(1), byStaff: false };
}

export const realTeamApi: TeamApi = {
  // the owner isn't in the staff list, so their row comes from the business profile and calendar
  getTeam: () =>
    call(async (): Promise<Team> => {
      const [members, { viewer }, { id }] = await Promise.all([listStaff(), businessApi.getProfile(), readOwner()]);
      const staff = staffOnly(members);
      const owner: TeamMember = { id, name: viewer.displayName, phone: '', role: 'owner', joinedAt: '' };
      return {
        members: [owner, ...staff.filter((member) => member.status === 'ACTIVE').map(toMember)],
        invites: staff.filter((member) => member.status !== 'ACTIVE').map((member) => toInvite(member)),
        plan: null,
      };
    }),

  inviteStaff: ({ name, phone, title }) =>
    call(
      async () => {
        const result = await apiRequest<ApiInviteResult>('/business/staff/invites', { method: 'POST', body: { name, phoneNumber: phone, ...(title ? { roleInBusiness: title } : {}) } });
        return toInvite(result.staffMember, result.invitationId);
      },
      // 409: already active staff or the owner. 429: resend cooldown or hourly limit
      { 409: 'already-registered', 503: 'send-failed' },
    ),

  // the backend resends when the same number is invited again
  resendInvite: (inviteId) =>
    call(
      async () => {
        const invite = staffOnly(await listStaff()).find((member) => member.id === inviteId);
        if (!invite) throw new HttpError(404, 'Invitation not found');
        const result = await apiRequest<ApiInviteResult>('/business/staff/invites', {
          method: 'POST',
          body: { name: invite.name, phoneNumber: invite.phoneNumber, ...(invite.roleInBusiness ? { roleInBusiness: invite.roleInBusiness } : {}) },
        });
        return toInvite(result.staffMember, result.invitationId);
      },
      { 503: 'send-failed' },
    ),

  cancelInvite: notYet('Cancelling an invite'),

  // the design has one switch for all staff; the backend keeps it per person, so the
  // switch reads as on only when every staff member has it on, and sets it for everyone
  getPermissions: () =>
    call(async () => {
      const staff = staffOnly(await listStaff());
      return { showPhonesToStaff: staff.length > 0 && staff.every((member) => member.canViewCustomerPhoneNumbers === true) };
    }),

  setShowPhonesToStaff: (on) =>
    call(async (): Promise<PermissionChange> => {
      const staff = staffOnly(await listStaff()).filter((member) => member.canViewCustomerPhoneNumbers !== on);
      for (const member of staff) {
        await apiRequest<unknown>(`/business/staff/${encodeURIComponent(member.id)}/permissions`, {
          method: 'PATCH',
          body: { canViewCustomerPhoneNumbers: on },
        });
      }
      const { viewer } = await businessApi.getProfile();
      return {
        id: `phones-${Date.now()}`,
        summary: `Phone numbers turned ${on ? 'on' : 'off'}`,
        actorName: viewer.displayName,
        actorRole: 'owner',
        at: new Date().toISOString(),
      };
    }),

  getPermissionChanges: ({ page }) =>
    call(async () => {
      const { history, pagination } = await apiRequest<{ history: ApiPermissionChange[]; pagination: ApiPagination }>(
        `/business/permission-history?page=${page}&limit=${PAGE_SIZE}`,
      );
      return {
        items: history.map((change): PermissionChange => {
          const { summary, byStaff } = summarise(change);
          return {
            id: change.id,
            summary,
            actorName: change.actorName ?? '',
            actorRole: byStaff ? 'staff' : 'owner',
            at: change.createdAt,
          };
        }),
        page: pagination.page,
        totalPages: Math.max(1, pagination.totalPages),
        total: pagination.total,
      };
    }),

  getStaffPreview: notYet('Staff preview'),
  getMyProfile: notYet('Your profile'),

  // TODO(backend): M-32 needs these. ask Daniel: what the invite link opens (team question 1),
  // whether joining signs the person in (the verify endpoint doesn't), a "send join code" call,
  // and per-staff sign-in history with a sign-out. until then the join flow stays on the mock
  getInvite: notYet('Staff invites'),
  sendJoinCode: notYet('Staff invites'),
  joinWithCode: notYet('Staff invites'),
  getStaffSignIn: notYet('Staff sign-in history'),
  signStaffOut: notYet('Signing staff out'),

  // from the link in the invite SMS. it doesn't sign the person in; they sign in with their phone next
  acceptInvite: ({ invitationId, phone, code }) =>
    checkCode(async () => {
      try {
        await apiRequest<unknown>('/business/staff/invites/verify', {
          method: 'POST',
          body: { invitationId, phoneNumber: phone, otp: code },
          anonymous: true,
        });
      } catch (error) {
        // 410: the seven-day invite ran out, same as an expired code to the screen
        if (error instanceof HttpError && error.status === 410) throw new HttpError(400, error.message);
        throw error;
      }
    }),
};

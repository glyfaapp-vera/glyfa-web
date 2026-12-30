// shapes from staging Swagger at /api/v1/docs (business staff and permission history)
//
// TODO(backend): not in the API yet, so these fail with 'server' until they are:
//   getStaffPreview, getMyProfile, and the plan with its
//   staff limit (GB0-184: 5 on Team, 20 on Studio). getTeam returns plan: null meanwhile

import { PAGE_SIZE } from '@/lib/paging';
import { businessApi } from '../businessApi';
import { HttpError, apiRequest } from '../http';
import { AuthApiError } from '../authTypes';
import type { PermissionChange, Team, TeamApi, TeamInvite, TeamMember } from '../teamTypes';
import { call } from './authReal';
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
  /** https://glyfa.app/j/{token}: reusable until it's accepted or cancelled */
  inviteLink?: string;
  /** before 2026-12-30 */
  invitationId?: string;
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

// the backend's link when it sent one, else the app's own join page for an older invitation id.
// TODO(backend): services, days and commission can't be set before someone joins (see M-31 notes)
const toInvite = (member: ApiStaffMember, link?: string | null): TeamInvite => ({
  id: member.id,
  name: member.name,
  phone: member.phoneNumber,
  title: member.roleInBusiness ?? undefined,
  sentAt: member.invitedAt ?? member.createdAt,
  expiresAt: member.inviteExpiresAt,
  link: link ?? null,
  setup: null,
});

const linkOf = (result: ApiInviteResult) => result.inviteLink ?? (result.invitationId ? joinLink(result.invitationId) : null);

/** a pending invite's link, read again (POST .../resend sends nothing, it only returns it) */
async function inviteLinkOf(staffMemberId: string): Promise<string | null> {
  try {
    return (await apiRequest<{ inviteLink: string }>(`/business/staff/invites/${encodeURIComponent(staffMemberId)}/resend`, { method: 'POST' })).inviteLink;
  } catch {
    return null;
  }
}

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
        invites: await Promise.all(staff.filter((member) => member.status !== 'ACTIVE').map(async (member) => toInvite(member, await inviteLinkOf(member.id)))),
        plan: null,
      };
    }),

  inviteStaff: ({ name, phone, title }) =>
    call(
      async () => {
        const result = await apiRequest<ApiInviteResult>('/business/staff/invites', { method: 'POST', body: { name, phoneNumber: phone, ...(title ? { roleInBusiness: title } : {}) } });
        return toInvite(result.staffMember, linkOf(result));
      },
      // 409: already active staff or the owner. 429: resend cooldown or hourly limit
      { 409: 'already-registered', 503: 'send-failed' },
    ),

  // the same link again: the backend keeps one per invite and sends nothing itself, the owner shares it
  resendInvite: (inviteId) =>
    call(async () => {
      const invite = staffOnly(await listStaff()).find((member) => member.id === inviteId && member.status !== 'ACTIVE');
      if (!invite) throw new HttpError(404, 'Invitation not found');
      return toInvite(invite, await inviteLinkOf(invite.id));
    }),

  // the link stops working; the same number can be invited again later
  cancelInvite: (inviteId) =>
    call(async () => {
      await apiRequest<unknown>(`/business/staff/invites/${encodeURIComponent(inviteId)}`, { method: 'DELETE' });
    }),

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

  // after they sign in with the invited number: the token is the last part of the invite link
  acceptInvite: (token) =>
    call(async () => {
      await apiRequest<unknown>('/business/staff/invites/accept', { method: 'POST', body: { token } });
    }, { 400: 'not-found', 409: 'conflict' }),
};

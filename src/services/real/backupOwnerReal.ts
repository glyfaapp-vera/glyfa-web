// X-04 on the backend: the owner picks a staff member (PUT /business/backup-owner), who accepts on
// their side; an accepted backup owner asks with one proof file, the owner has 7 days to decline,
// then glyfa checks the proof. TODO(backend): no way to remove a backup owner, to let a request
// through early, or to pick someone who isn't on the team. A request item's fields aren't in
// Swagger beyond id, status and ownerResponseDeadlineAt, so the rest is read with care

import { AuthApiError } from '../authTypes';
import { STOP_DAYS, type BackupCandidate, type BackupOwner, type BackupOwnerApi, type MyBackupRole, type TakeoverReason, type TakeoverRequest } from '../backupOwnerTypes';
import { apiRequest } from '../http';
import { call } from './authReal';
import { readAllPages } from './readAllPages';

interface ApiBackupOwner {
  memberId: string;
  name: string;
  roleInBusiness?: string | null;
  profilePicture?: string | null;
  acceptedAt: string | null;
}

interface ApiStaffMember {
  id: string;
  name: string;
  role: 'OWNER' | 'STAFF';
  roleInBusiness?: string | null;
  status: string;
  joinedAt: string | null;
  createdAt: string;
}

interface ApiAssignment {
  businessId: string;
  businessName: string;
  ownerName: string;
  acceptedAt: string | null;
}

type ApiTakeoverStatus = 'owner_response_window' | 'pending_admin_review' | 'declined' | 'rejected' | 'approved';
type ApiReason = 'owner_unreachable' | 'owner_left_business' | 'other';

export interface ApiTakeover {
  id: string;
  status: ApiTakeoverStatus | string;
  reason?: ApiReason;
  otherReason?: string | null;
  ownerResponseDeadlineAt?: string | null;
  createdAt?: string | null;
  requesterName?: string | null;
  requester?: { name?: string | null } | null;
  proofs?: unknown[] | null;
  approvedAt?: string | null;
  reviewedAt?: string | null;
}

const DAY_MS = 86_400_000;
const TAKEOVERS = '/business/takeovers';

const notYet = (what: string) => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

const TO_API_REASON: Record<TakeoverReason, ApiReason> = { unreachable: 'owner_unreachable', left: 'owner_left_business', other: 'other' };
const FROM_API_REASON: Record<ApiReason, TakeoverReason> = { owner_unreachable: 'unreachable', owner_left_business: 'left', other: 'other' };

const STATUS: Partial<Record<string, TakeoverRequest['status']>> = {
  owner_response_window: 'waiting',
  pending_admin_review: 'reviewing',
  approved: 'approved',
  declined: 'stopped',
};

function toBackupOwner(owner: ApiBackupOwner): BackupOwner {
  return { memberId: owner.memberId, name: owner.name, phone: '', status: owner.acceptedAt ? 'accepted' : 'invited', acceptedAt: owner.acceptedAt };
}

/** a request, or null when glyfa turned the proof down: nothing in the design for that yet, so they can ask again */
export function toTakeover(item: ApiTakeover, fallbackName = ''): TakeoverRequest | null {
  const status = STATUS[item.status];
  if (!status) return null;
  const stopBy = item.ownerResponseDeadlineAt ?? new Date(Date.parse(item.createdAt ?? '') + STOP_DAYS * DAY_MS).toISOString();
  return {
    id: item.id,
    byName: item.requesterName ?? item.requester?.name ?? fallbackName,
    reason: (item.reason && FROM_API_REASON[item.reason]) ?? 'other',
    details: item.otherReason ?? '',
    // one proof file a request
    proofCount: item.proofs?.length || 1,
    sentAt: item.createdAt ?? new Date(Date.parse(stopBy) - STOP_DAYS * DAY_MS).toISOString(),
    stopBy,
    status,
    approvedAt: status === 'approved' ? (item.approvedAt ?? item.reviewedAt ?? null) : null,
  };
}

async function readBackupOwner(): Promise<ApiBackupOwner | null> {
  return (await apiRequest<{ backupOwner: ApiBackupOwner | null }>('/business/backup-owner')).backupOwner;
}

async function newestTakeover(url: string, query: Record<string, string> = {}): Promise<ApiTakeover | null> {
  const page = await apiRequest<{ requests: ApiTakeover[] }>(`${url}?${new URLSearchParams({ page: '1', limit: '1', ...query })}`);
  return page.requests[0] ?? null;
}

async function myAssignments(): Promise<ApiAssignment[]> {
  return (await readAllPages<{ assignments: ApiAssignment[]; pagination?: { totalPages: number } }, ApiAssignment>('/business/backup-owner/assignments', (page) => page.assignments)).all;
}

export const realBackupOwnerApi: BackupOwnerApi = {
  support: { remove: false, allow: false, byPhone: false, proofFiles: 1 },

  getBackupOwner: () =>
    call(async () => {
      const owner = await readBackupOwner();
      return owner && toBackupOwner(owner);
    }),

  listCandidates: () =>
    call(async () => {
      const { staffMembers } = await apiRequest<{ staffMembers: ApiStaffMember[] }>('/business/staff');
      return staffMembers
        .filter((member) => member.role === 'STAFF' && member.status === 'ACTIVE')
        .map((member): BackupCandidate => ({ memberId: member.id, name: member.name, title: member.roleInBusiness ?? null, joinedAt: member.joinedAt ?? member.createdAt }));
    }),

  chooseBackupOwner: (choice) => {
    if (!('memberId' in choice)) return notYet('Choosing someone off the team');
    return call(
      async () => {
        await apiRequest<unknown>('/business/backup-owner', { method: 'PUT', body: { memberId: choice.memberId } });
        const owner = await readBackupOwner();
        if (!owner) throw new AuthApiError('server', 'Something went wrong');
        return toBackupOwner(owner);
      },
      { 409: 'conflict' },
    );
  },

  removeBackupOwner: () => notYet('Removing a backup owner'),

  getPendingTakeover: () =>
    call(async () => {
      const item = await newestTakeover(TAKEOVERS, { status: 'owner_response_window' });
      if (!item) return null;
      const request = toTakeover(item, item.requesterName || item.requester?.name ? '' : ((await readBackupOwner())?.name ?? ''));
      return request?.status === 'waiting' ? request : null;
    }),

  stopTakeover: (id) =>
    call(async () => {
      await apiRequest<unknown>(`${TAKEOVERS}/${encodeURIComponent(id)}/decline`, { method: 'POST' });
    }, { 409: 'conflict' }),

  allowTakeover: () => notYet('Letting a request through early'),

  getMyBackupRole: () =>
    call(async (): Promise<MyBackupRole> => {
      const [assignments, item] = await Promise.all([myAssignments(), newestTakeover(`${TAKEOVERS}/mine`)]);
      const assignment = assignments.find((each) => each.acceptedAt) ?? null;
      return {
        isBackup: Boolean(assignment),
        ownerName: assignment?.ownerName ?? '',
        businessName: assignment?.businessName ?? '',
        request: item && toTakeover(item),
      };
    }),

  requestTakeover: ({ reason, details, proof }) =>
    call(
      async () => {
        const assignment = (await myAssignments()).find((each) => each.acceptedAt);
        const file = proof[0];
        if (!assignment) throw new AuthApiError('forbidden', 'Only the backup owner can ask');
        if (!file) throw new AuthApiError('server', 'Add proof to send this');
        const form = new FormData();
        form.append('reason', TO_API_REASON[reason]);
        if (details.trim()) form.append('otherReason', details.trim());
        form.append('proof', file, file.name);
        const sent = await apiRequest<ApiTakeover>(`/business/${encodeURIComponent(assignment.businessId)}/takeovers`, { method: 'POST', body: form });
        const request = toTakeover({ ...sent, reason: TO_API_REASON[reason], otherReason: details.trim(), createdAt: sent.createdAt ?? new Date().toISOString() });
        if (!request) throw new AuthApiError('server', 'Something went wrong');
        return request;
      },
      { 409: 'conflict' },
    ),
};

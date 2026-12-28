// shapes from staging Swagger at /api/v1/docs (business staff and permission history)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import { realTeamApi } from './teamReal';

vi.mock('./availabilityReal', () => ({ readOwner: vi.fn(async () => ({ id: 'own-1', name: 'Amina', role: 'owner' })) }));

vi.mock('../businessApi', () => ({
  businessApi: { getProfile: vi.fn(async () => ({ viewer: { displayName: 'Amina', role: 'owner' }, profile: { name: 'Amina Home Care' } })) },
}));

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string, data?: unknown) =>
  jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message, ...(data ? { data } : {}) });

const staffMember = (overrides: Record<string, unknown>) => ({
  id: 'sm-1',
  name: 'Chioma',
  phoneNumber: '+2348031112233',
  role: 'STAFF',
  roleInBusiness: 'Senior stylist',
  canViewCustomerPhoneNumbers: false,
  status: 'ACTIVE',
  invitedAt: '2026-12-01T09:00:00.000Z',
  inviteExpiresAt: null,
  joinedAt: '2026-12-02T09:00:00.000Z',
  createdAt: '2026-12-01T09:00:00.000Z',
  ...overrides,
});

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } });
});

function request(index: number) {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  return { url, method: init.method, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
}

describe('the team list', () => {
  it('puts the owner first, active staff as members and pending or expired ones as invites', async () => {
    fetchMock.mockResolvedValue(
      ok({
        staffMembers: [
          staffMember({}),
          staffMember({ id: 'sm-2', name: 'Blessing', phoneNumber: '+2348039998877', status: 'PENDING', joinedAt: null, roleInBusiness: null }),
          staffMember({ id: 'sm-3', name: 'Tolu', status: 'EXPIRED', joinedAt: null }),
        ],
      }),
    );

    const team = await realTeamApi.getTeam();

    expect(request(0)).toMatchObject({ url: '/business/staff', method: 'GET' });
    expect(team.members).toEqual([
      { id: 'own-1', name: 'Amina', phone: '', role: 'owner', joinedAt: '' },
      { id: 'sm-1', name: 'Chioma', phone: '+2348031112233', role: 'staff', title: 'Senior stylist', joinedAt: '2026-12-02T09:00:00.000Z' },
    ]);
    expect(team.invites.map((invite) => invite.name)).toEqual(['Blessing', 'Tolu']);
    // no plan in the API yet, so no limit is applied
    expect(team.plan).toBeNull();
  });
});

describe('inviting staff', () => {
  it('sends name, phoneNumber and what they do, and returns the invite with its link', async () => {
    fetchMock.mockResolvedValue(
      ok({ staffMember: staffMember({ status: 'PENDING', joinedAt: null }), invitationId: 'inv-1', resendAvailableAt: '2026-12-03T09:01:00.000Z' }),
    );

    await expect(realTeamApi.inviteStaff({ name: 'Chioma', phone: '+2348031112233', title: 'Senior stylist' })).resolves.toMatchObject({
      id: 'sm-1',
      name: 'Chioma',
      phone: '+2348031112233',
      title: 'Senior stylist',
      sentAt: '2026-12-01T09:00:00.000Z',
      link: expect.stringMatching(/\/join\/inv-1$/),
      setup: null,
    });
    expect(request(0)).toMatchObject({ url: '/business/staff/invites', method: 'POST', body: { name: 'Chioma', phoneNumber: '+2348031112233', roleInBusiness: 'Senior stylist' } });
  });

  it('reports a number already on the team', async () => {
    fetchMock.mockResolvedValue(fail(409, 'The phone number already belongs to an active staff member'));
    const error = await realTeamApi.inviteStaff({ name: 'Chioma', phone: '+2348031112233' }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AuthApiError);
    expect((error as AuthApiError).code).toBe('already-registered');
  });

  it('resends by inviting the same number again', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ staffMembers: [staffMember({ id: 'sm-2', name: 'Blessing', status: 'PENDING', roleInBusiness: null })] }))
      .mockResolvedValueOnce(ok({ staffMember: staffMember({ id: 'sm-2', name: 'Blessing', status: 'PENDING' }), invitationId: 'inv-2' }));

    await realTeamApi.resendInvite('sm-2');
    expect(request(1)).toMatchObject({ url: '/business/staff/invites', body: { name: 'Blessing', phoneNumber: '+2348031112233' } });
  });
});

describe('customer phone numbers for staff', () => {
  it('reads as on only when every staff member has it on', async () => {
    fetchMock.mockResolvedValueOnce(ok({ staffMembers: [staffMember({ canViewCustomerPhoneNumbers: true }), staffMember({ id: 'sm-2' })] }));
    await expect(realTeamApi.getPermissions()).resolves.toEqual({ showPhonesToStaff: false });

    fetchMock.mockResolvedValueOnce(ok({ staffMembers: [staffMember({ canViewCustomerPhoneNumbers: true })] }));
    await expect(realTeamApi.getPermissions()).resolves.toEqual({ showPhonesToStaff: true });
  });

  it('updates each staff member who differs', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === '/business/staff'
        ? ok({ staffMembers: [staffMember({ canViewCustomerPhoneNumbers: true }), staffMember({ id: 'sm-2' }), staffMember({ id: 'sm-3' })] })
        : ok({ staffMember: staffMember({}) }),
    );

    const change = await realTeamApi.setShowPhonesToStaff(true);

    const patches = fetchMock.mock.calls.filter(([, init]) => (init as RequestInit).method === 'PATCH').map(([url, init]) => [url, JSON.parse(String((init as RequestInit).body))]);
    expect(patches).toEqual([
      ['/business/staff/sm-2/permissions', { canViewCustomerPhoneNumbers: true }],
      ['/business/staff/sm-3/permissions', { canViewCustomerPhoneNumbers: true }],
    ]);
    expect(change).toMatchObject({ summary: 'Phone numbers turned on', actorName: 'Amina', actorRole: 'owner' });
  });

  it('turns the permission history into one line per change', async () => {
    fetchMock.mockResolvedValue(
      ok({
        history: [
          { id: 'h3', actorName: 'Amina', targetName: 'Chioma', field: 'canViewCustomerPhoneNumbers', action: 'customer_phone_numbers_disabled', beforeValue: true, afterValue: false, createdAt: '2026-12-03T09:00:00.000Z' },
          { id: 'h2', actorName: 'Chioma', targetName: 'Chioma', field: 'status', action: 'staff_invitation_accepted', createdAt: '2026-12-02T09:00:00.000Z' },
          { id: 'h1', actorName: 'Amina', targetName: 'Chioma', field: 'status', action: 'staff_invited', createdAt: '2026-12-01T09:00:00.000Z' },
        ],
        pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
      }),
    );

    await expect(realTeamApi.getPermissionChanges({ page: 1 })).resolves.toEqual({
      items: [
        { id: 'h3', summary: 'Phone numbers turned off for Chioma', actorName: 'Amina', actorRole: 'owner', at: '2026-12-03T09:00:00.000Z' },
        { id: 'h2', summary: 'Chioma joined the team', actorName: 'Chioma', actorRole: 'staff', at: '2026-12-02T09:00:00.000Z' },
        { id: 'h1', summary: 'Chioma added as staff', actorName: 'Amina', actorRole: 'owner', at: '2026-12-01T09:00:00.000Z' },
      ],
      page: 1,
      totalPages: 1,
      total: 3,
    });
    expect(request(0).url).toBe('/business/permission-history?page=1&limit=10');
  });
});

describe('accepting an invite from the SMS link', () => {
  it('verifies the code without signing in', async () => {
    fetchMock.mockResolvedValue(ok({ staffMember: staffMember({}) }));
    await expect(realTeamApi.acceptInvite({ invitationId: 'inv-1', phone: '+2348031112233', code: '0427' })).resolves.toEqual({
      status: 'verified',
      value: undefined,
    });
    expect(request(0)).toMatchObject({ url: '/business/staff/invites/verify', body: { invitationId: 'inv-1', phoneNumber: '+2348031112233', otp: '0427' } });
  });

  it('treats a wrong code, a lock and a run-out invite like the other code screens', async () => {
    fetchMock.mockResolvedValueOnce(fail(400, 'Invitation code is incorrect', { attemptsLeft: 4 }));
    await expect(realTeamApi.acceptInvite({ invitationId: 'inv-1', phone: '+234', code: '0000' })).resolves.toEqual({ status: 'wrong', attemptsRemaining: 4 });

    fetchMock.mockResolvedValueOnce(fail(429, 'Locked', { attemptsLeft: 0, lockedUntil: '2026-12-03T09:15:00.000Z' }));
    await expect(realTeamApi.acceptInvite({ invitationId: 'inv-1', phone: '+234', code: '0000' })).resolves.toMatchObject({ status: 'locked' });

    fetchMock.mockResolvedValueOnce(fail(410, 'The seven-day invitation has expired'));
    await expect(realTeamApi.acceptInvite({ invitationId: 'inv-1', phone: '+234', code: '0427' })).resolves.toEqual({ status: 'expired' });
  });
});

describe('not in the backend yet', () => {
  it('fails clearly instead of pretending', async () => {
    for (const attempt of [realTeamApi.cancelInvite('sm-2'), realTeamApi.getStaffPreview('sm-1'), realTeamApi.getMyProfile()]) {
      await expect(attempt).rejects.toBeInstanceOf(AuthApiError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

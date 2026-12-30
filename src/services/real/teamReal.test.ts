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
    const list = ok({
      staffMembers: [
        staffMember({}),
        staffMember({ id: 'sm-2', name: 'Blessing', phoneNumber: '+2348039998877', status: 'PENDING', joinedAt: null, roleInBusiness: null }),
        staffMember({ id: 'sm-3', name: 'Tolu', status: 'EXPIRED', joinedAt: null }),
      ],
    });
    fetchMock.mockImplementation(async (url: string) => (url.endsWith('/resend') ? ok({ inviteLink: `https://glyfa.app/j/${url.split('/').at(-2)}` }) : list.clone()));

    const team = await realTeamApi.getTeam();

    expect(request(0)).toMatchObject({ url: '/business/staff', method: 'GET' });
    expect(team.members).toEqual([
      { id: 'own-1', name: 'Amina', phone: '', role: 'owner', joinedAt: '' },
      { id: 'sm-1', name: 'Chioma', phone: '+2348031112233', role: 'staff', title: 'Senior stylist', joinedAt: '2026-12-02T09:00:00.000Z' },
    ]);
    expect(team.invites.map((invite) => [invite.name, invite.link])).toEqual([
      ['Blessing', 'https://glyfa.app/j/sm-2'],
      ['Tolu', 'https://glyfa.app/j/sm-3'],
    ]);
    // no plan in the API yet, so no limit is applied
    expect(team.plan).toBeNull();
  });
});

describe('inviting staff', () => {
  it('sends name, phoneNumber and what they do, and returns the invite with its link', async () => {
    fetchMock.mockResolvedValue(
      ok({ staffMember: staffMember({ status: 'PENDING', joinedAt: null }), inviteLink: 'https://glyfa.app/j/a3e4b3c8' }),
    );

    await expect(realTeamApi.inviteStaff({ name: 'Chioma', phone: '+2348031112233', title: 'Senior stylist' })).resolves.toMatchObject({
      id: 'sm-1',
      name: 'Chioma',
      phone: '+2348031112233',
      title: 'Senior stylist',
      sentAt: '2026-12-01T09:00:00.000Z',
      link: 'https://glyfa.app/j/a3e4b3c8',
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

  it('gives the same link again to share, without inviting anew', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ staffMembers: [staffMember({ id: 'sm-2', name: 'Blessing', status: 'PENDING', roleInBusiness: null })] }))
      .mockResolvedValueOnce(ok({ inviteLink: 'https://glyfa.app/j/b7c9' }));

    await expect(realTeamApi.resendInvite('sm-2')).resolves.toMatchObject({ id: 'sm-2', link: 'https://glyfa.app/j/b7c9' });
    expect(request(1)).toMatchObject({ url: '/business/staff/invites/sm-2/resend', method: 'POST' });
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

describe('accepting an invite', () => {
  it('accepts with the link’s token once they’ve signed in with the invited number', async () => {
    fetchMock.mockResolvedValueOnce(ok({ staffMember: staffMember({}) }));
    await realTeamApi.acceptInvite('a3e4b3c8');
    expect(request(0)).toMatchObject({ url: '/business/staff/invites/accept', method: 'POST', body: { token: 'a3e4b3c8' } });
  });

  it('says when the number doesn’t match or the invite was cancelled', async () => {
    fetchMock.mockResolvedValueOnce(fail(409, 'The invitation is inactive or the signed-in phone number does not match'));
    await expect(realTeamApi.acceptInvite('a3e4b3c8')).rejects.toMatchObject({ code: 'conflict' });
  });
});

describe('cancelling an invite', () => {
  it('cancels the pending invite so its link stops working', async () => {
    fetchMock.mockResolvedValueOnce(ok({ staffMember: staffMember({ id: 'sm-2', status: 'DELETED' }) }));
    await realTeamApi.cancelInvite('sm-2');
    expect(request(0)).toMatchObject({ url: '/business/staff/invites/sm-2', method: 'DELETE' });
  });

  it('says when the invite isn’t there any more', async () => {
    fetchMock.mockResolvedValueOnce(fail(404, 'Pending staff invitation was not found'));
    await expect(realTeamApi.cancelInvite('sm-2')).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('not in the backend yet', () => {
  it('fails clearly instead of pretending', async () => {
    for (const attempt of [realTeamApi.getStaffPreview('sm-1'), realTeamApi.getMyProfile()]) {
      await expect(attempt).rejects.toBeInstanceOf(AuthApiError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
